// Helper to ensure user has a Zernio profile.

import { Response } from "express";
import zernio from "../config/zernio.js";
import { User } from "../models/user.model.js";
import { Account } from "../models/account.model.js";
import { AuthRequest } from "../middleware/authMiddleware.js";

class OwnershipConflict extends Error {}

const assertProfileOwner = async (profileId: string, userId: string) => {
  if (await User.exists({ zernioProfileId: profileId, _id: { $ne: userId } })) {
    throw new OwnershipConflict("Zernio profile is already assigned to another user");
  }
};

const getOrCreateZernioProfile = async (user: AuthRequest["user"]): Promise<string> => {
  // Reload the stored mapping in case another request has just connected the user.
  const currentUser = await User.findById(user._id);
  if (!currentUser) {
    throw new Error("User no longer exists");
  }

  if (currentUser.zernioProfileId) {
    await assertProfileOwner(currentUser.zernioProfileId, user._id);
    return currentUser.zernioProfileId;
  }

  const result = await zernio.profiles.createProfile({
    body: { name: `${currentUser.name || currentUser.email}'s workspace` },
  });
  const data = result.data as {
    profile?: { _id?: string; id?: string };
    _id?: string;
    id?: string;
  } | undefined;
  const created = data?.profile ?? data;
  const profileId = created?._id || created?.id;
  if (typeof profileId !== "string" || !profileId) {
    throw new Error("Failed to create Zernio profile - no ID returned");
  }
  await assertProfileOwner(profileId, user._id);

  // Keep the winning profile if two requests started with no saved mapping.
  const updated = await User.findOneAndUpdate(
    { _id: user._id, zernioProfileId: { $in: [null, ""] } },
    { $set: { zernioProfileId: profileId } },
    { returnDocument: "after" }
  );
  const savedProfileId = updated?.zernioProfileId ??
    (await User.findById(user._id))?.zernioProfileId;
  if (!savedProfileId) {
    throw new Error("Failed to save Zernio profile");
  }

  await assertProfileOwner(savedProfileId, user._id);
  return savedProfileId;
};

// Generate OAuth authorization URL
// GET /api/auth/:platform

export const generateAuthUrl = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { platform } = req.params;
    const appUrl = new URL(process.env.APP_URL ?? "");
    if (!["http:", "https:"].includes(appUrl.protocol) || appUrl.username || appUrl.password) {
      throw new Error("APP_URL must be an absolute HTTP(S) application URL");
    }
    if (req.headers.origin !== undefined && req.headers.origin !== appUrl.origin) {
      res.status(400).json({ error: "Origin is not allowed" });
      return;
    }
    const redirectUrl = new URL("/accounts", appUrl).href;
    const profileId = await getOrCreateZernioProfile(req.user);

    const result = await zernio.connect.getConnectUrl({
      path: { platform: platform as any },
      query: {
        profileId,
        redirect_url: redirectUrl,
      },
    });

    const data = result.data as any;
    console.log("getConnectUrl response:", JSON.stringify(data, null, 2));

    const authUrl = data.authUrl;
    if (!authUrl) {
      throw new Error(
        `Zernio return no authUrl. Full response: ${JSON.stringify(data)}`
      );
    }

    res.json({ url: authUrl });
  } catch (error: any) {
    res.status(error instanceof OwnershipConflict ? 409 : 500)
      .json({ error: error?.message || "Server Error" });
  }
};


// Sync connected accounts from Zernio into MongoDB
// GET /api/auth/sync (sync-accounts)

export const syncConnectedAccounts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const profileId = await getOrCreateZernioProfile(req.user);
    const result = await zernio.accounts.listAccounts({ query: { profileId } });

    const data = result.data as any;
    const zernioAccounts: any[] = data?.accounts || (Array.isArray(data) ? data : []);
    const supportedPlatforms = ["twitter", "linkedin", "facebook", "instagram"];
    const syncedAccounts = [];

    for (const zAccount of zernioAccounts) {
      const zid = zAccount._id || zAccount.id;

      if (typeof zid !== "string" || !zid) {
        console.warn("Skipping account with no ID:", zAccount);
        continue;
      }
      const rawPlatform = (zAccount.platform || zAccount.type || "").toLowerCase();
      const normalizedPlatform = supportedPlatforms.find(p => rawPlatform.includes(p));

      if (!normalizedPlatform) {
        console.warn(`Skipping unsupported platform: "${rawPlatform}"`);
        continue;
      }

      const accountProfileId = typeof zAccount.profileId === "string"
        ? zAccount.profileId
        : zAccount.profileId?._id ?? zAccount.profileId?.id;
      if (accountProfileId != null && accountProfileId !== profileId) {
        throw new OwnershipConflict("Zernio account belongs to another profile");
      }

      const account = await Account.findOneAndUpdate(
        { zernioAccountId: zid, user: req.user._id },
        {
          platform: normalizedPlatform,
          handle: zAccount.username || zAccount.displayName || zAccount.handle || zAccount.name || "Unknown",
          zernioAccountId: zid,
          status: zAccount.needsReconnection === true ? "disconnected" : "connected",
          avatarUrl: zAccount.avatarUrl || zAccount.picture || zAccount.profile_image_url,
        },
        { upsert: true, returnDocument: "after" }
      );
      syncedAccounts.push(account);
    }

    res.json(syncedAccounts);

  } catch (error: any) {
    if (error instanceof OwnershipConflict || error?.code === 11000) {
      res.status(409).json({
        message: error instanceof OwnershipConflict ? error.message : "Zernio account conflicts with an existing account",
      });
      return;
    }
    res.status(500).json({ message: error?.message || "Server Error" });

  }
}

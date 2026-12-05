// Helper to ensure user has a Zernio profile.

import { Response } from "express";
import zernio from "../config/zernio.js";
import { User } from "../models/user.model.js";
import { Account } from "../models/account.model.js";
import { AuthRequest } from "../middleware/authMiddleware.js";
import { getOrCreateZernioProfile } from "../helpers/getOrCreateZernioProfile.js";

// Generate OAuth authorization URL
// GET /api/auth/:platform

export const generateAuthUrl = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { platform } = req.params;
    const appUrl = new URL(process.env.APP_URL ?? "");
    if (
      !["http:", "https:"].includes(appUrl.protocol) ||
      appUrl.username ||
      appUrl.password
    ) {
      throw new Error("APP_URL must be an absolute HTTP(S) application URL");
    }
    if (
      req.headers.origin !== undefined &&
      req.headers.origin !== appUrl.origin
    ) {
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
    res.status(500).json({ message: error?.message || "Server Error" });
  }
};

// Sync connected accounts from Zernio into MongoDB
// GET /api/auth/sync (sync-accounts)

export const syncConnectedAccounts = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const profileId = await getOrCreateZernioProfile(req.user);
    const result = await zernio.accounts.listAccounts({ query: { profileId } });

    const data = result.data as any;
    const zernioAccounts: any[] =
      data?.accounts || (Array.isArray(data) ? data : []);
    const supportedPlatforms = ["twitter", "linkedin", "facebook", "instagram"];
    const syncedAccounts = [];

    for (const zAccount of zernioAccounts) {
      const zid = zAccount._id || zAccount.id;

      if (typeof zid !== "string" || !zid) {
        console.warn("Skipping account with no ID:", zAccount);
        continue;
      }
      const rawPlatform = (
        zAccount.platform ||
        zAccount.type ||
        ""
      ).toLowerCase();
      const normalizedPlatform = supportedPlatforms.find((p) =>
        rawPlatform.includes(p)
      );

      if (!normalizedPlatform) {
        console.warn(`Skipping unsupported platform: "${rawPlatform}"`);
        continue;
      }

      const account = await Account.findOneAndUpdate(
        { zernioAccountId: zid },
        {
          user: req.user._id,
          platform: normalizedPlatform,
          handle:
            zAccount.username || zAccount.name || zAccount.handle || "Unknown",
          zernioAccountId: zid,
          status: "connected",
          avatarUrl:
            zAccount.avatarUrl ||
            zAccount.picture ||
            zAccount.profile_image_url,
        },
        { upsert: true, returnDocument: "after" }
      );
      syncedAccounts.push(account);
    }

    res.json(syncedAccounts);
  } catch (error: any) {
    res.status(500).json({ message: error?.message || "Server Error" });
  }
};

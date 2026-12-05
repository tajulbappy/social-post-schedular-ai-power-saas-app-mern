import zernio from "../config/zernio.js";
import { AuthRequest } from "../middleware/authMiddleware.js";
import { User } from "../models/user.model.js";


// Helper to ensure user has a Zernio profile.

export const getOrCreateZernioProfile = async (
  user: AuthRequest["user"]
): Promise<string> => {
  try {
    const result = await zernio.profiles.listProfiles();
    const data = result.data as any;
    const profiles: any[] = Array.isArray(data)
      ? data
      : data?.profiles || data?.data || [];

    if (profiles.length > 0) {
      const pid = profiles[0]._id || profiles[0].id;
      await User.findByIdAndUpdate(user._id, { zernioProfileId: pid });
    }
    const createResult = await zernio.profiles.createProfile({
      body: { name: `${user.name || user.email}'s workspace` },
    });
    const createdData = (createResult.data as any)?.profile || createResult.data;

    const pid = createdData?._id || createdData?.id;
    if (typeof pid !== "string" || !pid) {
      throw new Error("Failed to create Zernio profile - no ID returned");
    }
    await User.findByIdAndUpdate(user._id, { zernioProfileId: pid });
    return pid;
  } catch (error: any) {
    console.error("Error in getOrCreateZernioProfile:", error);
    throw new Error(
      error?.message || "Failed to get or create Zernio profile"
    );
  }
};

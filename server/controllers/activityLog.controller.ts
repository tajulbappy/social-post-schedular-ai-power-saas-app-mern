// Get all activity logs

import { Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware.js";
import { ActivityLog } from "../models/activityLog.js";

// GET /api/activity
export const getActivityLog = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const activity = await ActivityLog.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate("relatedPost", "content");
  } catch (error: any) {
    res.status(500).json({ message: error?.message || "Server error" });
  }
};

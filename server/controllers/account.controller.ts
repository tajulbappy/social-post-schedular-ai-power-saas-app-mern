import { Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware.js";
import { Account } from "../models/account.model.js";
import zernio from "../config/zernio.js";


// Get all accounts
// GET /api/accounts
export const getAccounts = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const accounts = await Account.find({ user: req.user._id });
    res.status(200).json(accounts);
  } catch (error: any) {
    res.status(500).json({ message: error?.message || "Server error" });
  }
};

// Add a new account
// POST /api/accounts
export const addAccount = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { platform, handle, avatarUrl } = req.body;

    const account = await Account.create({
      user: req.user._id,
      platform,
      handle,
      avatarUrl,
    });
    await account.save();

    res.status(201).json(account);
  } catch (error: any) {
    res.status(500).json({ message: error?.message || "Server error" });
  }
};

// Disconnect (delete) an account
// DELETE /api/accounts/:id
export const disconnectAccount = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const account = await Account.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!account) {
      res.status(400).json({ message: "Account not found or not authorized" });
      return;
    }
    if (account.zernioAccountId) {
      try {
        // Call the Zernio API to disconnect the account
        await zernio.accounts.deleteAccount({
          path: { accountId: account.zernioAccountId },
        });
      } catch (error: any) {
        res.status(500).json({
          message: error?.message || "Failed to disconnect account from Zernio",
        });
        return;
      }
    }

    await account.deleteOne();
    res.json({ message: "Account disconnected and deleted successfully" });
  } catch (error: any) {
    res.status(500).json({ message: error?.message || "Server error" });
  }
};

import express from "express";
import {
  generateAuthUrl,
  syncConnectedAccounts,
} from "../controllers/socialAuth.controller.js";
import { protect } from "../middleware/authMiddleware.js";

const socialAuthRouter = express.Router();

socialAuthRouter.get("/:platform/url", protect, generateAuthUrl);
socialAuthRouter.get("/sync", protect, syncConnectedAccounts); // (sync-accounts)

export default socialAuthRouter;

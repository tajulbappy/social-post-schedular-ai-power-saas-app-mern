import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { getActivityLog } from "../controllers/activityLog.controller.js";

const activityLogRouter = express.Router();

activityLogRouter.get("/", protect, getActivityLog);

export default activityLogRouter;

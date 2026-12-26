import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import connectDB from "./config/db.js";
// import { Account } from "./models/account.model.js";
import authRouter from "./routes/auth.route.js";
import socialAuthRouter from "./routes/socialAuth.route.js";
import accountRouter from "./routes/account.route.js";
import postRouter from "./routes/post.route.js";
import activityLogRouter from "./routes/activityLog.route.js";
import { initScheduler } from "./services/schedulerService.js";

const app = express();

// Database connection
await connectDB();
// await Account.init();

// Middleware
app.use(cors());
app.use(express.json());

const port = process.env.PORT || 3000;

app.get("/", (_req: Request, res: Response) => {
  res.send("Server is Live! ");
});

// ── Endpoint routes ─────────────────────
app.use("/api/auth", authRouter);
app.use("/api/oauth", socialAuthRouter);
app.use("/api/accounts", accountRouter);
app.use("/api/posts", postRouter);
app.use("/api/activity", activityLogRouter);

// Initialize Scheduler
initScheduler();

// Global Error Handler
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res
    .status(500)
    .send(
      err?.response?.data?.message || err?.message || "Internal Server Error"
    );
});

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});

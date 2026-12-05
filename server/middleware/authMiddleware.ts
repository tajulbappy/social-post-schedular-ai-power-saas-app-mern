import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { jwtSecret } from "../config/auth.js";
import { User } from "../models/user.model.js";

export interface AuthRequest extends Request {
  user?: any;
}

export const protect = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      token = req.headers.authorization.split(" ")[1];
      const decoded = jwt.verify(token, jwtSecret);
      if (typeof decoded !== "object" || decoded === null || typeof decoded.id !== "string" || !decoded.id) {
        res.status(401).json({ message: "Not authorized, invalid token payload" });
        return;
      }

      const user = await User.findById(decoded.id).select("-password");
      if (!user) {
        res.status(401).json({ message: "Not authorized, user not found" });
        return;
      }

      req.user = user;
      next();
    } catch (error: any) {
      res.status(401).json({
        message: error?.message || "Not authorized, token failed",
      });
    }
  } else {
      res.status(401).json({message: "Not authorized, no token"});
  }
};

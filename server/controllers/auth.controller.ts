import { Request, Response } from "express";
import { User } from "../models/user.model.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const generateToken = (id: string) => {
  if (typeof id !== "string" || id.trim() === "") {
    throw new Error("User ID must be a non-empty string");
  }

  const secretKey = process.env.JWT_SECRET;
  if (typeof secretKey !== "string" || secretKey.trim() === "") {
    throw new Error(
      "JWT_SECRET environment variable must be a non-empty string"
    );
  }

  const expiresIn = "30d"; // Token expires in 30 days
  try {
    const token = jwt.sign({ id }, secretKey, { expiresIn });
    return token;
  } catch (error) {
    console.error("Failed to create JWT:", error);
    throw error;
  }
};

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;

const isValidPassword = (value: unknown): value is string =>
  isNonEmptyString(value) && Buffer.byteLength(value, "utf8") <= 72;

// Register a new user : POST /api/auth/register
export const registerUser = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { name, email, password } = req.body ?? {};
    if (
      !isNonEmptyString(name) ||
      !isNonEmptyString(email) ||
      !isValidPassword(password)
    ) {
      res
        .status(400)
        .json({
          message:
            "Name, email and a password of 1 to 72 UTF-8 bytes are required",
        });
      return;
    }
    const userExist = await User.findOne({ email });
    if (userExist) {
      res.status(400).json({ message: "User already exists" });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      name,
      email,
      password: hashedPassword,
    });

    if (newUser) {
      res.status(201).json({
        _id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        token: generateToken(newUser._id.toString()),
      });
    } else {
      res.status(400).json({ message: "Invalid user data" });
    }
  } catch {
    res.status(500).json({ message: "Server error" });
  }
};

// Login a user : POST /api/auth/login

export const loginUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body ?? {};
    if (!isNonEmptyString(email) || !isValidPassword(password)) {
      res
        .status(400)
        .json({
          message: "Email and a password of 1 to 72 UTF-8 bytes are required",
        });
      return;
    }
    const user = await User.findOne({ email });

    if (user && (await bcrypt.compare(password, user.password))) {
      res.status(200).json({
        _id: user._id,
        name: user.name,
        email: user.email,
        token: generateToken(user._id.toString()),
      });
    } else {
      res.status(401).json({ message: "Invalid email or password" });
    }
  } catch {
    res.status(500).json({ message: "Server error" });
  }
};

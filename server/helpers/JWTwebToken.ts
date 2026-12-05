// wil be used to generate JWT token for user authentication


// const jwt = require("jsonwebtoken");
import jwt from "jsonwebtoken";

const generateToken = (
  payload: object,
  secretKey: string,
  expiresIn: NonNullable<jwt.SignOptions["expiresIn"]>
) => {
  // Validate payload
  if (typeof payload !== "object" || !payload) {
    throw new Error("Payload must be a non-empty object");
  }

  // Validate secretKey
  if (typeof secretKey !== "string" || secretKey.trim() === "") {
    throw new Error("SecretKey must be a non-empty string");
  }

  // ✅ Validate expiresIn
  if (expiresIn === undefined || expiresIn === null || (typeof expiresIn === "string" && expiresIn.length === 0)) {
    throw new Error("expiresIn must be provided (e.g. '7d', '1h', '20m')");
  }

  try {
    const token = jwt.sign(payload, secretKey, { expiresIn });
    return token;
  } catch (error) {
    console.error("Failed to create JWT:", error);
    throw error;
  }
};

export default generateToken;

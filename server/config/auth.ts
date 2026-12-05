import "dotenv/config";

const secret = process.env.JWT_SECRET;
if (!secret?.trim()) {
  throw new Error("JWT_SECRET must be set and non-empty");
}

export const jwtSecret = secret;

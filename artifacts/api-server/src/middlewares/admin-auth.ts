import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const _jwtSecret = process.env["JWT_SECRET"];
if (!_jwtSecret && process.env["NODE_ENV"] === "production") {
  console.error("[FATAL] JWT_SECRET environment variable must be set in production. Refusing to start with insecure default.");
  process.exit(1);
}
const JWT_SECRET = _jwtSecret || "scl-dev-secret-change-in-prod";

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as any;
    if (payload.role !== "admin") {
      return res.status(403).json({ error: "Forbidden" });
    }
    (req as any).admin = payload;
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

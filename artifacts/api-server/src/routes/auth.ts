import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../lib/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

const router = Router();

const _jwtEnv = process.env["JWT_SECRET"];
if (!_jwtEnv && process.env["NODE_ENV"] === "production") {
  console.error("[FATAL] JWT_SECRET environment variable must be set in production. Refusing to start with insecure default.");
  process.exit(1);
}
const JWT_SECRET = _jwtEnv || "scl-dev-secret-change-in-prod";

router.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }

    const users = await db.select().from(usersTable).where(eq(usersTable.email, email.trim().toLowerCase())).limit(1);
    const user = users[0];

    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    return res.json({ token, email: user.email, role: user.role });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message ?? "Server error" });
  }
});

export default router;

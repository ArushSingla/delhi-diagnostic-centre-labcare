import jwt from "jsonwebtoken";
import { config } from "../config/env.js";

export function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    },
    config.jwtSecret,
    { expiresIn: "7d" },
  );
}

export function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication token required. Please sign in." });
  }

  const token = header.slice(7).trim();
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired session token. Please sign in again." });
  }
}

export function adminOnly(req, res, next) {
  if (req.user?.role !== "ADMIN") {
    return res.status(403).json({ error: "Access denied. Administrator privileges required." });
  }
  next();
}

export function staffOnly(req, res, next) {
  if (req.user?.role !== "ADMIN" && req.user?.role !== "LAB_TECHNICIAN") {
    return res.status(403).json({ error: "Access denied. Clinical staff credentials required." });
  }
  next();
}

export function signIn(user) {
  const token = generateToken(user);
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}

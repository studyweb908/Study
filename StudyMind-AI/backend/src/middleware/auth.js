import jwt from "jsonwebtoken";
import { getJwtSecret } from "../config/jwt.js";

export function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
  try {
    const token = header.split(" ")[1];
    const payload = jwt.verify(token, getJwtSecret());
    req.user = { id: payload.id, email: payload.email };
    next();
  } catch {
    return res.status(401).json({ success: false, message: "Invalid token" });
  }
}

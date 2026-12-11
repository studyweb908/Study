import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { User } from "../models/User.js";
import { getJwtSecret } from "../config/jwt.js";

function verifyPassword(plain, stored) {
  if (!stored || !plain) return Promise.resolve(false);
  if (stored.startsWith("scrypt:")) {
    const parts = stored.split(":");
    if (parts.length !== 3) return Promise.resolve(false);
    const derived = crypto.scryptSync(plain, parts[1], 64);
    const expected = Buffer.from(parts[2], "hex");
    if (derived.length !== expected.length) return Promise.resolve(false);
    return Promise.resolve(crypto.timingSafeEqual(derived, expected));
  }
  return bcrypt.compare(plain, stored);
}

function signToken(user) {
  return jwt.sign({ id: user._id, email: user.email }, getJwtSecret(), {
    expiresIn: "7d",
  });
}

function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    avatar: user.avatar || "",
    authProvider: user.googleId ? "google" : "local",
  };
}

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: "Missing fields" });
    }
    const exists = await User.findByEmail(email);
    if (exists) {
      return res.status(409).json({ success: false, message: "Email already registered" });
    }
    const hash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hash });
    const token = signToken(user);
    res.status(201).json({
      success: true,
      token,
      user: publicUser(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findByEmail(email);
    if (!user?.password) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }
    const valid = await verifyPassword(password, user.password);
    if (!valid) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }
    const token = signToken(user);
    res.json({
      success: true,
      token,
      user: publicUser(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function googleAuth(req, res, next) {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ success: false, message: "Missing Google credential" });
    }
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      return res.status(503).json({ success: false, message: "Google sign-in not configured" });
    }

    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
    const payload = ticket.getPayload();
    const email = payload?.email;
    const googleId = payload?.sub;
    const name = payload?.name || email?.split("@")[0] || "Student";
    const avatar = payload?.picture;

    if (!email) {
      return res.status(400).json({ success: false, message: "Google account email unavailable" });
    }

    let user = await User.findByEmailOrGoogleId(email, googleId);
    if (!user) {
      user = await User.create({ name, email, googleId, avatar });
    } else if (!user.googleId) {
      user = await User.updateById(user._id, {
        googleId,
        ...(avatar ? { avatar } : {}),
      });
    } else if (avatar && user.avatar !== avatar) {
      user = await User.updateById(user._id, { avatar });
    }

    const token = signToken(user);
    res.json({ success: true, token, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function getProfile(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    res.json({
      success: true,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        avatar: user.avatar || "",
        bio: user.bio,
        preferences: user.preferences,
        authProvider: user.googleId ? "google" : "local",
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const { name, bio, preferences, password, newPassword } = req.body;
    const patch = {};
    if (name) patch.name = name;
    if (bio !== undefined) patch.bio = bio;
    if (preferences) patch.preferences = { ...user.preferences, ...preferences };
    if (newPassword) {
      if (!user.password) {
        return res.status(400).json({
          success: false,
          message: "Google accounts manage password through Google",
        });
      }
      if (!password) {
        return res.status(400).json({ success: false, message: "Current password required" });
      }
      const valid = await verifyPassword(password, user.password);
      if (!valid) {
        return res.status(401).json({ success: false, message: "Current password incorrect" });
      }
      patch.password = await bcrypt.hash(newPassword, 12);
    }

    const updated = await User.updateById(user._id, patch);

    res.json({
      success: true,
      user: {
        id: String(updated._id),
        name: updated.name,
        email: updated.email,
        avatar: updated.avatar || "",
        bio: updated.bio,
        preferences: updated.preferences,
        authProvider: updated.googleId ? "google" : "local",
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function uploadAvatar(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    if (user.googleId) {
      return res.status(400).json({
        success: false,
        message: "Google profile photo is managed by your Google account",
      });
    }
    if (!req.file?.buffer?.length) {
      return res.status(400).json({ success: false, message: "No image uploaded" });
    }

    const { storeFile } = await import("../services/storage.service.js");
    const stored = await storeFile(req.file.buffer, req.file.originalname, req.file.mimetype);
    const updated = await User.updateById(user._id, { avatar: stored.url });

    res.json({
      success: true,
      user: {
        id: String(updated._id),
        name: updated.name,
        email: updated.email,
        avatar: updated.avatar || "",
        bio: updated.bio,
        preferences: updated.preferences,
        authProvider: "local",
      },
    });
  } catch (err) {
    next(err);
  }
}

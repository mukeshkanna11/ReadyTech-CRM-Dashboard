import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import rateLimit from "express-rate-limit";
import { recordSecurityAlert } from "../utils/notificationSettings.js";
import { createChallenge, readChallenge, verifySecondFactor } from "../utils/twoFactor.js";

const router = express.Router();

/* Brute-force guard for password sign-in / sign-up (per IP).
   Successful sign-ins don't count, so normal use is unaffected. */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many sign-in attempts. Please try again later." },
});
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many sign-up attempts. Please try again later." },
});


/* =========================================================
   TOKEN
========================================================= */
const generateToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET not configured");
  }

  return jwt.sign(
    {
      id: user._id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d",
    }
  );
};

/* =========================================================
   ADMIN LOGIN
   POST /api/auth/login
========================================================= */
router.post("/login", loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const user = await User.findOne({
      email: normalizedEmail,
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    // 🔐 2FA: password OK → second step required, no session yet
    if (user.twoFactor?.enabled) {
      return res.status(200).json({ success: true, twoFactorRequired: true, challengeToken: createChallenge(user, "admin") });
    }

    const token = generateToken(user);

    recordSecurityAlert({
      workspaceId: user.workspace || user._id,
      user: user._id,
      action: "LOGIN",
      description: `${user.name} (${user.email}, ${user.role}) signed in at ${new Date().toISOString()} from ${req.ip || "unknown IP"}`,
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user,
    });
  } catch (error) {
    console.error("ADMIN LOGIN ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

/* =========================================================
   USER LOGIN
   POST /api/auth/user-login
========================================================= */
router.post("/user-login", loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const user = await User.findOne({
      email: normalizedEmail,
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    if (user.role === "admin") {
      return res.status(403).json({
        success: false,
        message: "Admin must login from admin panel",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Account is inactive",
      });
    }

    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    // 🔐 2FA: password OK → second step required, no session yet
    if (user.twoFactor?.enabled) {
      return res.status(200).json({ success: true, twoFactorRequired: true, challengeToken: createChallenge(user, "user") });
    }

    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user);

    recordSecurityAlert({
      workspaceId: user.workspace || user._id,
      user: user._id,
      action: "LOGIN",
      description: `${user.name} (${user.email}, ${user.role}) signed in at ${new Date().toISOString()} from ${req.ip || "unknown IP"}`,
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user,
    });
  } catch (error) {
    console.error("USER LOGIN ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

/* =========================================================
   2FA LOGIN STEP
   POST /api/auth/2fa/verify  { challengeToken, code | recoveryCode }
========================================================= */
const twoFactorLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many verification attempts. Please try again later." },
});

router.post("/2fa/verify", twoFactorLimiter, async (req, res) => {
  try {
    const { challengeToken, code, recoveryCode } = req.body || {};
    const challenge = readChallenge(challengeToken);
    if (!challenge) {
      return res.status(401).json({ success: false, message: "Verification expired. Please sign in again." });
    }

    const user = await User.findById(challenge.sub);
    if (!user || !user.twoFactor?.enabled) {
      return res.status(401).json({ success: false, message: "Verification expired. Please sign in again." });
    }
    if (challenge.panel === "user" && (user.role === "admin" || !user.isActive)) {
      return res.status(403).json({ success: false, message: "Account cannot sign in here" });
    }

    const method = await verifySecondFactor(user._id, { code, recoveryCode });
    if (!method) {
      return res.status(401).json({ success: false, message: "Invalid or already used authentication code" });
    }

    if (challenge.panel === "user") {
      user.lastLogin = new Date();
      await user.save();
    }

    const token = generateToken(user);

    recordSecurityAlert({
      workspaceId: user.workspace || user._id,
      user: user._id,
      action: "LOGIN",
      description: `${user.name} (${user.email}, ${user.role}) signed in with 2FA (${method === "recovery" ? "recovery code" : "authenticator"}) at ${new Date().toISOString()} from ${req.ip || "unknown IP"}`,
    });

    return res.status(200).json({ success: true, message: "Login successful", token, user });
  } catch (error) {
    console.error("2FA VERIFY ERROR:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

/* =========================================================
   REGISTER
   POST /api/auth/register
========================================================= */
router.post("/register", registerLimiter, async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role,
      department,
      designation,
      company,
      employeeId,
      joiningDate,
    } = req.body;
    // `isActive` from the body is deliberately ignored (see CREATE USER).

    /* ---------------- VALIDATION ---------------- */

    // Public sign-up can only request a customer ("client") account.
    // Admins and employees are provisioned by an administrator
    // (POST /api/admin/users), never self-assigned.
    if (role !== undefined && role !== null && role !== "" && role !== "client") {
      return res.status(403).json({
        success: false,
        message: "Only customer accounts can be self-registered; staff accounts are created by an administrator",
      });
    }

    if (!name?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Name is required",
      });
    }

    if (!email?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    if (!password?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Password is required",
      });
    }

    if (!department) {
      return res.status(400).json({
        success: false,
        message: "Department is required",
      });
    }

    if (!designation) {
      return res.status(400).json({
        success: false,
        message: "Designation is required",
      });
    }

    /* ---------------- EMAIL ---------------- */

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "User already exists",
      });
    }

    /* ---------------- CREATE USER ---------------- */

    const user = new User({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: password.trim(),

      role: "client",

      department: department.trim(),
      designation: designation.trim(),

      company: company?.trim() || null,
      employeeId: employeeId?.trim() || null,
      joiningDate: joiningDate || null,

      // Self-registered accounts start inactive and get no token; an
      // administrator activates them (PUT /api/admin/users/:id).
      isActive: false,
    });

    await user.save();

    /* ---------------- RESPONSE ---------------- */

    const userResponse = user.toObject();

    delete userResponse.passwordHash;

    return res.status(201).json({
      success: true,
      message: "Registration received. Your account will be activated by an administrator.",
      user: {
        ...userResponse,
        id: user._id,
      },
    });
  } catch (error) {
    console.error("REGISTER ERROR:", error);

    /* Mongoose validation error */
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map(
        (err) => err.message
      );

      return res.status(400).json({
        success: false,
        message: messages.join(", "),
      });
    }

    /* Duplicate email */
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message || "Server error",
    });
  }
});

export default router;
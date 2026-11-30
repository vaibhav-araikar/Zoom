import express from "express";

import {
  login,
  register,
  addToHistory,
  getUserHistory,
  getCurrentUser,
  logout,
  updateProfile,
} from "../controllers/user.controller.js";

import { createMeeting } from "../controllers/meetingRoom.controller.js";

import { requireLiveSession, touchSession } from "../utils/session.js";

const router = express.Router();

// =====================================
// PUBLIC ROUTES
// =====================================

// Login user
router.route("/login").post(login);

// Register new user
router.route("/register").post(register);

// =====================================
// SESSION VALIDATION MIDDLEWARE
// =====================================

// Iske niche wale sabhi routes par token validation hoga
router.use(requireLiveSession);

// =====================================
// SESSION MANAGEMENT
// =====================================

// Check session without extending expiry
router.get("/session", (req, res) => {
  return res.status(200).json({
    message: "Session is active",
    expiresAt: req.sessionUser.tokenExpiresAt,
  });
});

// Extend session when user interacts with website
router.post("/activity", async (req, res) => {
  try {
    const session = await touchSession(req.sessionToken);

    if (!session) {
      return res.status(401).json({
        message: "Session expired",
      });
    }

    return res.status(200).json({
      expiresAt: session.tokenExpiresAt,
    });
  } catch (error) {
    console.error("Session activity error:", error.message);

    return res.status(500).json({
      message: "Unable to update session",
    });
  }
});

// =====================================
// PROTECTED USER ROUTES
// =====================================

// Verify login token and get user details
router.route("/me").get(getCurrentUser);

// Logout the current user
router.route("/logout").post(logout);

// Update logged in user's profile
router.route("/profile").patch(updateProfile);

// =====================================
// MEETING ROUTES
// =====================================

// Create a new meeting
router.route("/create_meeting").post(createMeeting);

// Add meeting to user history
router.route("/add_to_history").post(addToHistory);

// Get all meetings from user history
router.route("/history").get(getUserHistory);

export default router;

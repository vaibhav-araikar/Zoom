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

import { requireLiveSession, touchSession } from "../utils/session.js";

import { createMeeting } from "../controllers/meetingRoom.controller.js";

const router = express.Router();

router.route("/login").post(login);
router.route("/register").post(register);
router.route("/add_to_history").post(addToHistory);
router.route("/history").get(getUserHistory);

// Verify login token and get user details
router.route("/me").get(getCurrentUser);

// Logout the current user
router.route("/logout").post(logout);

// Update logged in user's profile
router.route("/profile").patch(updateProfile);

// Create a new meeting
router.route("/create_meeting").post(createMeeting);

export default router;

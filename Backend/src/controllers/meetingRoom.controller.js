import crypto from "crypto";
import { User } from "../models/user.model.js";
import { MeetingRoom } from "../models/meetingRoom.model.js";

// Create a new meeting for the logged in user
const createMeeting = async (req, res) => {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Login token is required",
    });
  }

  const token = authorization.slice(7).trim();

  if (!token) {
    return res.status(401).json({
      message: "Login token is required",
    });
  }

  try {
    // Verify logged in user
    const user = await User.findOne({ token }).select("_id");

    if (!user) {
      return res.status(401).json({
        message: "Invalid login token",
      });
    }

    // Backend par unique meeting code generate karna
    const meetingCode = crypto.randomUUID();

    // Meeting owner ko database mein save karna
    const meetingRoom = await MeetingRoom.create({
      code: meetingCode,
      owner: user._id,
    });

    return res.status(201).json({
      message: "Meeting created successfully",
      meetingCode: meetingRoom.code,
    });
  } catch (error) {
    console.error("Create meeting error:", error.message);

    return res.status(500).json({
      message: "Unable to create meeting",
    });
  }
};

export { createMeeting };

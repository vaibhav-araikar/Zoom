import mongoose from "mongoose";

const meetingRoomSchema = new mongoose.Schema(
  {
    // Unique meeting code
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    // Meeting create karne wale user ki ID
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Host meeting end karega tab date store hogi
    endedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

const MeetingRoom = mongoose.model("MeetingRoom", meetingRoomSchema);

export { MeetingRoom };

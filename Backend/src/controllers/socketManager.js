import { Server } from "socket.io";
import { User } from "../models/user.model.js";
import { MeetingRoom } from "../models/meetingRoom.model.js";
import { findValidSession, touchSession } from "../utils/session.js";

// room path -> array of socket ids
let connections = Object.create(null);

// room path -> array of chat messages
let messages = Object.create(null);

// socket id -> time the user connected
let timeOnline = Object.create(null);

// Meetings currently being ended by their host
const endingRooms = new Set();

const connectToSocketServer = (server) => {
  const io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
      allowedHeaders: ["*"],
      credentials: true,
    },
  });

  // =====================================
  // HELPER FUNCTIONS
  // =====================================

  // Room ke sabhi participants ki identity bhejna
  const broadcastParticipants = (room) => {
    const participants = (connections[room] || [])
      .map((socketId) => {
        const participantSocket = io.sockets.sockets.get(socketId);

        return participantSocket?.data.participant;
      })
      .filter(Boolean);

    // Room ke sabhi users ko updated participant list bhejna
    connections[room]?.forEach((socketId) => {
      io.to(socketId).emit("participants-updated", participants);
    });
  };

  // =====================================
  // SOCKET AUTHENTICATION
  // =====================================

  // Socket connect hone se pehle account identity verify karna
  io.use(async (socket, next) => {
    const { token, displayName } = socket.handshake.auth || {};

    if (
      typeof displayName !== "string" ||
      !displayName.trim() ||
      displayName.trim().length > 80
    ) {
      return next(new Error("Enter a display name of 1 to 80 characters"));
    }

    const participant = {
      socketId: socket.id,
      displayName: displayName.trim(),
      role: "guest",
      micOn: null,
      cameraOn: null,
      screenSharing: false,
    };

    try {
      // Guest ke paas token nahi hoga
      if (token !== null && token !== undefined) {
        if (typeof token !== "string" || !token.trim()) {
          return next(new Error("Invalid login token. Please login again."));
        }

        const user = await User.findOne({ token }).select("_id");

        if (!user) {
          return next(new Error("Invalid login token. Please login again."));
        }

        // Role client se nahi, backend verification se decide hoga
        participant.role = "member";
        socket.data.userId = user._id.toString();
      }

      socket.data.participant = participant;

      next();
    } catch (error) {
      console.error("Socket authentication error:", error.message);

      next(new Error("Unable to verify your account. Please try again."));
    }
  });

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    timeOnline[socket.id] = new Date();

    // =====================================
    // JOIN CALL
    // =====================================

    socket.on("join-call", async (path) => {
      // Ab room path mein sirf meeting code aayega
      if (typeof path !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(path)) {
        socket.emit("join-error", "Invalid meeting code");
        return;
      }

      // Ek socket ek hi meeting join karega
      if (socket.data.room || socket.data.isJoining) return;

      socket.data.isJoining = true;

      try {
        // Database se actual meeting details fetch karna
        const meetingRoom = await MeetingRoom.findOne({
          code: path,
        });

        if (!socket.connected) return;

        if (!meetingRoom) {
          socket.emit("join-error", "Meeting does not exist");
          return;
        }

        if (meetingRoom.endedAt || endingRooms.has(path)) {
          socket.emit("join-error", "This meeting has ended");
          return;
        }

        // Meeting owner hi host hoga
        if (
          socket.data.userId &&
          meetingRoom.owner.toString() === socket.data.userId
        ) {
          socket.data.participant.role = "host";
        } else if (socket.data.userId) {
          socket.data.participant.role = "member";
        } else {
          socket.data.participant.role = "guest";
        }

        if (connections[path] === undefined) {
          connections[path] = [];
        }

        connections[path].push(socket.id);

        socket.data.room = path;

        // Sirf verified participant ki identity call sphere ko bhejna
        socket.emit("participant-identity", socket.data.participant);

        // Sabhi participants ki updated list bhejna
        broadcastParticipants(path);

        // send EVERY user in the room: (new user's id, full list of ids)
        connections[path].forEach((id) => {
          io.to(id).emit("user-joined", socket.id, connections[path]);
        });

        // send old chat messages to the user who just joined
        if (messages[path] !== undefined) {
          messages[path].forEach((msg) => {
            io.to(socket.id).emit(
              "chat-message",
              msg.data,
              msg.sender,
              msg["socket-id-sender"],
            );
          });
        }
      } catch (error) {
        console.error("Join meeting error:", error.message);

        socket.emit("join-error", "Unable to join meeting");
      } finally {
        socket.data.isJoining = false;
      }
    });

    // =====================================
    // SIGNAL (WebRTC offer / answer / ice)
    // =====================================

    socket.on("signal", (toId, message) => {
      const room = socket.data.room;

      // Sirf same room ke participants ke beech signaling allow karna
      if (
        !room ||
        !connections[room]?.includes(toId) ||
        typeof message !== "string"
      ) {
        return;
      }

      io.to(toId).emit("signal", socket.id, message);
    });

    // =====================================
    // PARTICIPANT MEDIA STATUS
    // =====================================

    socket.on("media-status", (status) => {
      const room = socket.data.room;

      if (!room || !connections[room]?.includes(socket.id)) {
        return;
      }

      if (
        !status ||
        typeof status.micOn !== "boolean" ||
        typeof status.cameraOn !== "boolean" ||
        typeof status.screenSharing !== "boolean"
      ) {
        return;
      }

      const participant = socket.data.participant;

      // Status same hai toh unnecessary broadcast nahi karna
      if (
        participant.micOn === status.micOn &&
        participant.cameraOn === status.cameraOn &&
        participant.screenSharing === status.screenSharing
      ) {
        return;
      }

      participant.micOn = status.micOn;
      participant.cameraOn = status.cameraOn;
      participant.screenSharing = status.screenSharing;

      broadcastParticipants(room);
    });

    // =====================================
    // HOST CONTROLS
    // =====================================

    socket.on("host-action", async (request, callback) => {
      // Frontend ko action ka result bhejna
      const reply = (success, message) => {
        if (typeof callback === "function") {
          callback({ success, message });
        }
      };

      const room = socket.data.room;

      // Sirf host ko privileged actions allow karna
      if (
        !room ||
        socket.data.participant.role !== "host" ||
        !connections[room]?.includes(socket.id)
      ) {
        return reply(false, "Only the host can perform this action");
      }

      if (!request || typeof request !== "object") {
        return reply(false, "Invalid request");
      }

      const { action, targetId } = request;

      try {
        // Host ka token dobara verify karna
        const token = socket.handshake.auth?.token;

        if (typeof token !== "string" || !token.trim()) {
          return reply(false, "Invalid login session");
        }

        const user = await User.findOne({
          _id: socket.data.userId,
          token,
        }).select("_id");

        if (!user) {
          return reply(false, "Your login session is no longer valid");
        }

        if (
          !socket.connected ||
          socket.data.room !== room ||
          !connections[room]?.includes(socket.id)
        ) {
          return reply(false, "You are no longer in this meeting");
        }

        if (endingRooms.has(room)) {
          return reply(false, "Meeting is already ending");
        }

        // =====================================
        // MUTE ALL PARTICIPANTS
        // =====================================

        if (action === "mute-all") {
          connections[room].forEach((id) => {
            const target = io.sockets.sockets.get(id);

            // Host ka microphone mute nahi karna
            if (target && target.data.participant.role !== "host") {
              target.emit("host-command", "mute-mic");
            }
          });

          return reply(true, "Mute requests sent");
        }

        // =====================================
        // END MEETING FOR EVERYONE
        // =====================================

        if (action === "end-meeting") {
          endingRooms.add(room);

          try {
            const endedMeeting = await MeetingRoom.findOneAndUpdate(
              {
                code: room,
                owner: user._id,
                endedAt: null,
              },
              {
                $set: {
                  endedAt: new Date(),
                },
              },
              {
                new: true,
              },
            );

            if (!endedMeeting) {
              return reply(false, "Meeting is already ended or unavailable");
            }

            const participantIds = [...(connections[room] || [])];

            reply(true, "Meeting ended");

            participantIds.forEach((id) => {
              const participantSocket = io.sockets.sockets.get(id);

              if (participantSocket) {
                participantSocket.emit("meeting-ended");

                participantSocket.disconnect(true);
              }
            });
          } finally {
            endingRooms.delete(room);
          }

          return;
        }

        // =====================================
        // INDIVIDUAL PARTICIPANT CONTROLS
        // =====================================

        if (
          typeof targetId !== "string" ||
          !connections[room]?.includes(targetId)
        ) {
          return reply(false, "Participant is not in this meeting");
        }

        const targetSocket = io.sockets.sockets.get(targetId);

        if (!targetSocket) {
          return reply(false, "Participant is unavailable");
        }

        if (targetSocket.data.participant.role === "host") {
          return reply(false, "Cannot perform this action on the host");
        }

        // Mute selected participant
        if (action === "mute-mic") {
          targetSocket.emit("host-command", "mute-mic");

          return reply(true, "Mute request sent");
        }

        // Turn off selected participant's camera
        if (action === "stop-video") {
          targetSocket.emit("host-command", "stop-video");

          return reply(true, "Camera-off request sent");
        }

        // Remove selected participant from meeting
        if (action === "remove-participant") {
          targetSocket.emit("removed-from-meeting");

          targetSocket.disconnect(true);

          return reply(true, "Participant removed");
        }

        return reply(false, "Unknown host action");
      } catch (error) {
        console.error("Host action error:", error.message);

        return reply(false, "Unable to perform host action");
      }
    });

    // =====================================
    // CHAT MESSAGE
    // =====================================

    socket.on("chat-message", (data) => {
      // Previous room-search logic (replaced by socket.data.room):
      // object.entries == ye connections ke andar jitni bhi entries hai vo sab laa kr denga
      // agar kuch nahi mila to koi nahi hai
      const matchingRoom = socket.data.room;

      if (!matchingRoom || !connections[matchingRoom]?.includes(socket.id)) {
        return;
      }

      if (typeof data !== "string" || !data.trim()) {
        return;
      }

      // Sender ka naam server par saved meeting identity se lena
      const sender = socket.data.participant.displayName;

      if (messages[matchingRoom] === undefined) {
        messages[matchingRoom] = [];
      }

      messages[matchingRoom].push({
        sender: sender,
        data: data,
        "socket-id-sender": socket.id,
      });

      console.log("message", matchingRoom, ":", sender, data);

      // socket id sender is liye kyuki hum detect kr sake ki kaha se aa rha hai
      connections[matchingRoom].forEach((element) => {
        io.to(element).emit("chat-message", data, sender, socket.id);
      });
    });

    // =====================================
    // DISCONNECT
    // =====================================

    socket.on("disconnect", () => {
      var diffTime = Math.abs(timeOnline[socket.id] - new Date());

      console.log("User left:", socket.id, "after", diffTime, "ms");

      const room = socket.data.room;

      if (room && connections[room]) {
        const index = connections[room].indexOf(socket.id);

        // user mil gaya hai
        if (index !== -1) {
          connections[room].splice(index, 1);

          // tell everyone left in the room
          connections[room].forEach((id) => {
            io.to(id).emit("user-left", socket.id);
          });

          // agar room khali ho gaya to delete kar do
          if (connections[room].length === 0) {
            delete connections[room];

            // Empty meeting ki temporary chat bhi clear karna
            delete messages[room];
          } else {
            // User leave hone par participant list update karna
            broadcastParticipants(room);
          }
        }
      }

      delete timeOnline[socket.id];
    });
  });

  return io;
};

export default connectToSocketServer;

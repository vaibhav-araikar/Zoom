import { Server } from "socket.io";
import { User } from "../models/user.model.js";

// room path -> array of socket ids
let connections = Object.create(null);

// room path -> array of chat messages
let messages = Object.create(null);

// socket id -> time the user connected
let timeOnline = Object.create(null);

const connectToSocketServer = (server) => {
  const io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
      allowedHeaders: ["*"],
      credentials: true,
    },
  });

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
    socket.on("join-call", (path) => {
      // Ab room path mein sirf meeting code aayega
      if (typeof path !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(path)) {
        socket.emit("join-error", "Invalid meeting code");
        return;
      }

      // Ek socket ek hi meeting join karega
      if (socket.data.room) return;

      if (connections[path] === undefined) {
        connections[path] = [];
      }

      connections[path].push(socket.id);

      socket.data.room = path;

      // Sirf verified participant ki identity frontend ko bhejna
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

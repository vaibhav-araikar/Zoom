import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { AuthContext } from "../contexts/AuthContext";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button, IconButton, TextField, Badge, Avatar } from "@mui/material";
import { io } from "socket.io-client";
import styles from "../styles/videoComponent.module.css";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import CallEndIcon from "@mui/icons-material/CallEnd";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";
import StopScreenShareIcon from "@mui/icons-material/StopScreenShare";
import ChatIcon from "@mui/icons-material/Chat";
import SendIcon from "@mui/icons-material/Send";
import PersonIcon from "@mui/icons-material/Person";
import GroupsIcon from "@mui/icons-material/Groups";
import ParticipantsPanel from "./ParticipantsPanel";
import server from "../environment";

// Improve audio quality by enabling echo cancellation, noise suppression, and auto gain control
const audioConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  channelCount: 1,
};

// Backend Socket.IO server
const server_url = server;
// Use the production server URL from environment.js

const connections = {};

// ICE candidates that arrive before the remote description is set
const pendingIce = {};

const peerConfigConnections = {
  iceServers: [
    {
      urls: "stun:stun.l.google.com:19302",
    },
  ],
};

// helper that adds local tracks with addTrack (addStream is deprecated)
const addLocalTracks = (peerConnection) => {
  if (!window.localStream) return;

  const senders = peerConnection.getSenders();

  window.localStream.getTracks().forEach((track) => {
    const alreadyAdded = senders.some((s) => s.track === track);

    if (!alreadyAdded) {
      peerConnection.addTrack(track, window.localStream);
    }
  });
};

// format a Date as e.g. "10:42 PM"
const formatTime = (date) =>
  new Date(date).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

export default function VideoMeetComponent() {
  const navigate = useNavigate();

  // URL se meeting code lena
  const { url: meetingCode } = useParams();

  // AuthContext se pata chalega ki user logged in hai ya guest
  const { userData, isAuthenticated, isChecking, authError, addToUserHistory } =
    useContext(AuthContext);

  // =====================================
  // REFS
  // =====================================

  const socketRef = useRef(null);
  const socketIdRef = useRef(null);
  const joiningRef = useRef(false);
  const meetingIdentityRef = useRef(null);
  const localVideoRef = useRef(null);

  // Meeting leave hone ke baad pending media requests ko ignore karna
  const mediaRequestVersion = useRef(0);
  const audioContextsRef = useRef(new Set());

  // Store remote videos
  const videoRef = useRef([]);

  // chat refs
  const chatEndRef = useRef(null);
  const showModalRef = useRef(false);

  // =====================================
  // STATE
  // =====================================

  const [videoAvailable, setVideoAvailable] = useState(true);
  const [audioAvailable, setAudioAvailable] = useState(true);

  // Local camera/microphone state
  const [video, setVideo] = useState(true);
  const [audio, setAudio] = useState(true);

  const [screenAvailable, setScreenAvailable] = useState(false);
  const [screen, setScreen] = useState(false);

  const [askForUsername, setAskForUsername] = useState(true);
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState("");

  const [guestName, setGuestName] = useState("");
  const [memberDisplayName, setMemberDisplayName] = useState(null);

  // Meeting ke sabhi participants ki details
  const [participants, setParticipants] = useState([]);

  // Socket ID se participant ki details jaldi find karna (O(1) average lookup)
  const participantById = useMemo(() => {
    return new Map(
      participants.map((participant) => [participant.socketId, participant]),
    );
  }, [participants]);

  // Participants panel open aur close karne ke liye
  const [showParticipants, setShowParticipants] = useState(false);

  // Registered user ka name database se aur guest ka name input se aayega
  const registeredName = userData?.name?.trim() || "Member";

  // Registered user apna meeting display name bhi change kar sakta hai
  const displayName = isAuthenticated
    ? (memberDisplayName ?? registeredName)
    : guestName;

  const username = displayName.trim();

  // Optional: put your profile picture URL here (or load it from your user data).
  // If it is empty, a demo "user" avatar is shown automatically.
  const [profilePic, setProfilePic] = useState("");

  const [newMessages, setNewMessages] = useState(0);
  const [showModal, setShowModal] = useState(false);

  // chat
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");

  // Remote video list
  const [videos, setVideos] = useState([]);

  // =====================================
  // GET PERMISSION
  // =====================================

  const getPermission = async () => {
    const requestVersion = mediaRequestVersion.current;

    try {
      console.log("Requesting camera and microphone permission...");

      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: audioConstraints,
        // Use the defined audio constraints for better quality
      });

      if (requestVersion !== mediaRequestVersion.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      console.log("Permission granted");
      console.log("Stream:", stream);

      // Save stream
      window.localStream = stream;

      setVideoAvailable(true);
      setAudioAvailable(true);

      // Show local video
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      // Check screen sharing
      if (navigator.mediaDevices.getDisplayMedia) {
        setScreenAvailable(true);
      }
    } catch (error) {
      if (requestVersion !== mediaRequestVersion.current) return;

      console.error("Camera/Microphone permission error:", error);

      setVideoAvailable(false);
      setAudioAvailable(false);
    }
  };

  // =====================================
  // SIGNAL MESSAGE FROM SERVER
  // =====================================

  let gotMessageFromServer = (fromId, message) => {
    var signal;

    try {
      signal = JSON.parse(message);
    } catch (error) {
      console.error("Invalid signal:", error);
      return;
    }

    if (!signal || typeof signal !== "object") return;

    // signal can arrive before the connection exists -> would crash
    if (!connections[fromId]) return;

    // matlab from id mai nahi huuu
    if (fromId !== socketIdRef.current) {
      if (signal.sdp) {
        connections[fromId]
          .setRemoteDescription(new RTCSessionDescription(signal.sdp))
          .then(() => {
            // apply ICE candidates that arrived early
            (pendingIce[fromId] || []).forEach((candidate) =>
              connections[fromId]
                .addIceCandidate(new RTCIceCandidate(candidate))
                .catch((e) => console.log(e)),
            );

            pendingIce[fromId] = [];

            if (signal.sdp.type === "offer") {
              connections[fromId]
                .createAnswer()
                .then((description) => {
                  connections[fromId]
                    .setLocalDescription(description)
                    .then(() => {
                      socketRef.current?.emit(
                        "signal",
                        fromId,
                        JSON.stringify({
                          sdp: connections[fromId].localDescription,
                        }),
                      );
                    })
                    .catch((e) => console.log(e));
                })
                .catch((e) => console.log(e));
            }
          })
          .catch((e) => console.log(e));
      }

      if (signal.ice) {
        // queue the candidate until the remote description exists
        if (
          connections[fromId].remoteDescription &&
          connections[fromId].remoteDescription.type
        ) {
          connections[fromId]
            .addIceCandidate(new RTCIceCandidate(signal.ice))
            .catch((e) => console.log(e));
        } else {
          pendingIce[fromId] = pendingIce[fromId] || [];
          pendingIce[fromId].push(signal.ice);
        }
      }
    }
  };

  let getUserMediaSuccess = (stream) => {
    try {
      window.localStream.getTracks().forEach((track) => track.stop());
    } catch (e) {
      console.log(e);
    }

    window.localStream = stream;

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }

    for (let id in connections) {
      if (id === socketIdRef.current) continue;

      addLocalTracks(connections[id]);

      connections[id].createOffer().then((description) => {
        console.log(description);

        connections[id]
          .setLocalDescription(description)
          .then(() => {
            socketRef.current?.emit(
              "signal",
              id,
              JSON.stringify({
                sdp: connections[id].localDescription,
              }),
            );
          })
          .catch((e) => console.log(e));
      });
    }

    // abhi jop bhi track tha hamare paas vo band ho gaya hai
    stream.getTracks().forEach(
      (track) =>
        (track.onended = () => {
          setVideo(false);
          setAudio(false);

          try {
            let tracks = localVideoRef.current.srcObject.getTracks();

            tracks.forEach((track) => track.stop());
          } catch (e) {
            console.log(e);
          }

          // blacksilence stream for when user has no camera/mic
          let blackSilence = (...args) =>
            new MediaStream([black(...args), silence()]);

          window.localStream = blackSilence();

          if (localVideoRef.current) {
            localVideoRef.current.srcObject = window.localStream;
          }

          for (let id in connections) {
            addLocalTracks(connections[id]);

            connections[id].createOffer().then((description) => {
              connections[id]
                .setLocalDescription(description)
                .then(() => {
                  socketRef.current?.emit(
                    "signal",
                    id,
                    JSON.stringify({
                      sdp: connections[id].localDescription,
                    }),
                  );
                })
                .catch((e) => console.log(e));
            });
          }
        }),
    );
  }; // <-- getUserMediaSuccess ends HERE

  // =====================================
  // CHAT MESSAGE
  // =====================================

  // called for every message coming from the server
  // (server should emit: "chat-message", data, sender, socketIdSender, profilePic)
  const addMessageToChat = (data, sender, socketIdSender, senderPic) => {
    console.log("New chat message received");

    // our own message is already added locally when we send it
    if (socketIdSender && socketIdSender === socketIdRef.current) return;

    setMessages((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        text: data,
        sender: sender || "User",
        profilePic: senderPic || "",
        mine: false,
        time: new Date(),
      },
    ]);

    // show unread badge only when chat is closed
    if (!showModalRef.current) {
      setNewMessages((prev) => prev + 1);

      // prev + 1 is liye use kya kiya kyuki setState is asynchronous and prev state is needed to increment
      // increment the unread message count only if the chat is closed
      // increment is used to show the number of unread messages in the badge
    }
  };

  // send a message to everyone in the call
  const sendMessage = () => {
    const text = message.trim();

    if (!text || !socketRef.current?.connected || !meetingIdentityRef.current) {
      return;
    }

    // Backend verified meeting name use karna
    const senderName = meetingIdentityRef.current.displayName;

    socketRef.current.emit("chat-message", text);

    // add our own message locally (shown on the LEFT)
    setMessages((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        text,
        sender: senderName,
        profilePic,
        mine: true,
        time: new Date(),
      },
    ]);

    setMessage("");
  };

  const handleChatKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // keep latest message in view (newest at the bottom)
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({
        behavior: "smooth",
      });
    }
  }, [messages, showModal]);

  // =====================================
  // CREATE PEER CONNECTION
  // =====================================

  const createPeerConnection = (socketListId, id) => {
    console.log("Creating peer connection for:", socketListId);

    const peerConnection = new RTCPeerConnection(peerConfigConnections);

    connections[socketListId] = peerConnection;

    // ICE CANDIDATE
    peerConnection.onicecandidate = (event) => {
      if (event.candidate !== null && socketRef.current) {
        socketRef.current.emit(
          "signal",
          socketListId,
          JSON.stringify({
            ice: event.candidate,
          }),
        );
      }
    };

    // REMOTE STREAM
    peerConnection.ontrack = (event) => {
      const remoteStream = event.streams[0];

      if (!remoteStream) {
        return;
      }

      console.log("Remote stream received:", socketListId);

      const videoExists = videoRef.current.find(
        (video) => video.socketId === socketListId,
      );

      if (videoExists) {
        const updatedVideos = videoRef.current.map((video) => {
          if (video.socketId === socketListId) {
            return {
              ...video,
              stream: remoteStream,
            };
          }

          return video;
        });

        videoRef.current = updatedVideos;
        setVideos(updatedVideos);
      } else {
        const newVideo = {
          socketId: socketListId,
          stream: remoteStream,
          audio: true,
          playsInline: true,
        };

        const updatedVideos = [...videoRef.current, newVideo];

        videoRef.current = updatedVideos;
        setVideos(updatedVideos);
      }
    };

    // CONNECTION STATE
    peerConnection.onconnectionstatechange = () => {
      console.log(
        `Peer ${socketListId} state:`,
        peerConnection.connectionState,
      );
    };

    // ADD LOCAL STREAM
    addLocalTracks(connections[socketListId]);

    if (id === socketIdRef.current) {
      for (let id2 in connections) {
        if (id2 === socketIdRef.current) continue;

        addLocalTracks(connections[id2]);

        connections[id2]
          .createOffer()
          .then((description) => {
            connections[id2].setLocalDescription(description).then(() => {
              socketRef.current?.emit(
                "signal",
                id2,
                JSON.stringify({
                  // sdp = session description protocol
                  sdp: connections[id2].localDescription,
                }),
              );
            });
          })
          .catch((error) => {
            console.error("Error creating offer for peer connection:", error);
          });
      }
    }

    return peerConnection;
  };

  // =====================================
  // CONNECT TO SOCKET SERVER
  // =====================================

  let connectToSocketServer = () => {
    // never keep two sockets open
    if (socketRef.current) {
      socketRef.current.removeAllListeners();
      socketRef.current.disconnect();
    }

    setParticipants([]);

    // Sirf registered user ki history save karna
    const joinToken = isAuthenticated ? localStorage.getItem("token") : null;

    let historySaveStarted = false;
    let joinConfirmed = false;

    if (isAuthenticated && !joinToken) {
      joiningRef.current = false;
      setIsJoining(false);
      setJoinError("Please login again before joining.");
      return;
    }

    // Ek join attempt mein history sirf ek baar save karna
    const saveJoinedMeeting = async () => {
      if (
        historySaveStarted ||
        !["host", "member"].includes(meetingIdentityRef.current?.role) ||
        !joinToken ||
        !meetingCode ||
        localStorage.getItem("token") !== joinToken
      ) {
        return;
      }

      historySaveStarted = true;

      try {
        await addToUserHistory(meetingCode);
      } catch (error) {
        console.error("Unable to save meeting history:", error.message);
      }
    };

    // Token aur meeting display name handshake mein bhejna
    socketRef.current = io(server_url, {
      secure: false,
      autoConnect: false,
      auth: {
        token: joinToken,
        displayName: username,
      },
    });

    const socket = socketRef.current;

    socket.on("signal", gotMessageFromServer);

    socket.on("connect", () => {
      // set the id BEFORE joining, so it is ready when user-joined arrives
      socketIdRef.current = socket.id;

      socket.emit("join-call", meetingCode);
    });

    // Backend se verified identity receive karna
    socket.on("participant-identity", (participant) => {
      if (socketRef.current !== socket) return;

      meetingIdentityRef.current = participant;

      console.log("Verified participant:", participant);
    });

    // Backend se updated participant list receive karna
    socket.on("participants-updated", (participantList) => {
      if (socketRef.current !== socket) return;

      if (!Array.isArray(participantList)) return;

      setParticipants(participantList);

      console.log("Meeting participant count:", participantList.length);
    });

    // =====================================
    // HOST COMMANDS
    // =====================================

    // Host se microphone ya camera off karne ka command receive karna
    socket.on("host-command", (command) => {
      if (socketRef.current !== socket) return;

      const stream = window.localStream;

      const isSharingScreen = Boolean(stream && stream === window.screenStream);

      if (command === "mute-mic") {
        // Screen share ka system audio microphone se alag hai
        if (!isSharingScreen) {
          stream?.getAudioTracks().forEach((track) => {
            track.enabled = false;
          });

          setAudio(false);
        }

        console.log("Microphone mute requested by host");
      }

      if (command === "stop-video") {
        // Camera band karna, screen sharing interrupt nahi karna
        if (!isSharingScreen) {
          stream?.getVideoTracks().forEach((track) => {
            track.enabled = false;
          });

          setVideo(false);
        }

        console.log("Camera off requested by host");
      }
    });

    // Host ne participant ko meeting se remove kiya
    socket.on("removed-from-meeting", () => {
      if (socketRef.current !== socket) return;

      goBack();

      alert("You have been removed by the host.");
    });

    // Host ne meeting sabhi ke liye end ki
    socket.on("meeting-ended", () => {
      if (socketRef.current !== socket) return;

      goBack();

      alert("The host has ended this meeting.");
    });

    // Server connection fail hone par error show karna
    const handleJoinError = (errorMessage) => {
      if (socketRef.current !== socket) return;

      if (joinConfirmed) {
        alert(errorMessage);
        goBack();
        return;
      }

      socket.removeAllListeners();
      socket.disconnect();

      socketRef.current = null;
      socketIdRef.current = null;
      meetingIdentityRef.current = null;
      joiningRef.current = false;

      setParticipants([]);
      setIsJoining(false);
      setJoinError(errorMessage);
    };

    socket.on("join-error", handleJoinError);

    // Reconnect hone par duplicate event listeners register nahi honge
    socket.on("chat-message", addMessageToChat);

    socket.on("user-joined", (id, clients) => {
      console.log("user-joined", id, clients); // debug: check in both windows

      if (!Array.isArray(clients)) {
        console.error("user-joined received no clients list:", id, clients);

        return;
      }

      // Server se apna room join confirm hone ke baad history save karna
      if (
        socketRef.current === socket &&
        id === socket.id &&
        clients.includes(socket.id)
      ) {
        joinConfirmed = true;
        joiningRef.current = false;

        setIsJoining(false);
        setJoinError("");

        // Hide lobby
        setAskForUsername(false);

        void saveJoinedMeeting();
      }

      clients.forEach((socketListId) => {
        if (socketListId === socketIdRef.current) return;
        if (connections[socketListId]) return;

        connections[socketListId] = new RTCPeerConnection(
          peerConfigConnections,
        );

        pendingIce[socketListId] = [];

        // Wait for their ICE candidate
        connections[socketListId].onicecandidate = function (event) {
          if (event.candidate != null) {
            socketRef.current?.emit(
              "signal",
              socketListId,
              JSON.stringify({
                ice: event.candidate,
              }),
            );
          }
        };

        // Wait for their video stream
        connections[socketListId].ontrack = (event) => {
          const stream = event.streams[0];

          if (!stream) return;

          setVideos((prev) => {
            const exists = prev.some((v) => v.socketId === socketListId);

            const updated = exists
              ? prev.map((v) =>
                  v.socketId === socketListId ? { ...v, stream } : v,
                )
              : [
                  ...prev,
                  {
                    socketId: socketListId,
                    stream,
                    autoplay: true,
                    playsinline: true,
                  },
                ];

            videoRef.current = updated;

            return updated;
          });
        };

        // Add local tracks
        if (window.localStream !== undefined && window.localStream !== null) {
          addLocalTracks(connections[socketListId]);
        } else {
          let blackSilence = (...args) =>
            new MediaStream([black(...args), silence()]);

          window.localStream = blackSilence();

          addLocalTracks(connections[socketListId]);
        }
      });

      // The user who just joined sends offers to everyone else
      if (id === socketIdRef.current) {
        for (let id2 in connections) {
          if (id2 === socketIdRef.current) continue;

          const peerConnection = connections[id2];

          peerConnection
            .createOffer()
            .then((description) =>
              peerConnection.setLocalDescription(description),
            )
            .then(() => {
              if (
                socketRef.current !== socket ||
                connections[id2] !== peerConnection ||
                !socket.connected
              ) {
                return;
              }

              socket.emit(
                "signal",
                id2,
                JSON.stringify({
                  sdp: peerConnection.localDescription,
                }),
              );
            })
            .catch((e) => console.log(e));
        }
      }
    });

    // USER LEFT
    socket.on("user-left", (id) => {
      console.log("User left:", id);

      if (connections[id]) {
        connections[id].close();
        delete connections[id];
      }

      delete pendingIce[id];

      const updatedVideos = videoRef.current.filter(
        (video) => video.socketId !== id,
      );

      videoRef.current = updatedVideos;

      setVideos(updatedVideos);

      setParticipants((previousParticipants) =>
        previousParticipants.filter(
          (participant) => participant.socketId !== id,
        ),
      );
    });

    // =====================================
    // SOCKET DISCONNECT
    // =====================================

    // Socket disconnect hone par purani peer connections clear karna
    socket.on("disconnect", (reason) => {
      if (socketRef.current !== socket) return;

      Object.keys(connections).forEach((id) => {
        connections[id].close();
        delete connections[id];
      });

      Object.keys(pendingIce).forEach((id) => {
        delete pendingIce[id];
      });

      videoRef.current = [];

      setVideos([]);
      setParticipants([]);

      meetingIdentityRef.current = null;
      socketIdRef.current = null;

      // Server ne intentionally disconnect kiya hai
      if (reason === "io server disconnect") {
        goBack();
      }
    });

    // SOCKET ERROR
    socket.on("connect_error", (error) => {
      console.error("Socket connection error:", error);

      // Initial failure par lobby mein error show karna; reconnect retry allow karna
      if (!joinConfirmed || !socket.active) {
        handleJoinError(
          error.message || "Unable to connect. Please try again.",
        );
      }
    });

    // Sabhi event listeners ready hone ke baad socket connect karna
    socket.connect();
  }; // <-- connectToSocketServer ends HERE

  let silence = () => {
    let ctx = new AudioContext();

    audioContextsRef.current.add(ctx);

    let oscillator = ctx.createOscillator();

    let dst = oscillator.connect(ctx.createMediaStreamDestination());

    oscillator.start();

    ctx.resume();

    return Object.assign(dst.stream.getAudioTracks()[0], {
      enabled: false,
    });
  };

  let black = ({ width = 640, height = 480 } = {}) => {
    let canvas = Object.assign(document.createElement("canvas"), {
      width,
      height,
    });

    canvas.getContext("2d").fillRect(0, 0, width, height);

    let stream = canvas.captureStream();

    return Object.assign(stream.getVideoTracks()[0], {
      enabled: false,
    });
  };

  // =====================================
  // GET USER MEDIA
  // =====================================

  const getUserMedia = async () => {
    const requestVersion = mediaRequestVersion.current;

    try {
      console.log("Getting user media...");

      // Stop previous stream
      if (window.localStream) {
        window.localStream.getTracks().forEach((track) => {
          track.stop();
        });
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: video && videoAvailable,
        audio: audio && audioAvailable ? audioConstraints : false,
      });

      if (requestVersion !== mediaRequestVersion.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      console.log("New stream:", stream);

      window.localStream = stream;

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;

        console.log("Video attached successfully");
      }

      // Update tracks on existing peer connections
      Object.keys(connections).forEach((socketListId) => {
        const peerConnection = connections[socketListId];

        if (!peerConnection) {
          return;
        }

        const senders = peerConnection.getSenders();

        stream.getTracks().forEach((track) => {
          const sender = senders.find(
            (sender) => sender.track && sender.track.kind === track.kind,
          );

          if (sender) {
            sender.replaceTrack(track).catch((error) => {
              console.error("Replace track error:", error);
            });
          } else {
            peerConnection.addTrack(track, stream);
          }
        });
      });
    } catch (error) {
      console.error("Error getting user media:", error);
    }
  };

  // =====================================
  // LIVE PARTICIPANT MEDIA STATUS
  // =====================================

  // Camera aur microphone ka actual local track status bhejna
  useEffect(() => {
    if (askForUsername) return;

    let lastSentStatus = "";

    const publishMediaStatus = () => {
      const socket = socketRef.current;

      if (
        !socket?.connected ||
        meetingIdentityRef.current?.socketId !== socket.id
      ) {
        lastSentStatus = "";
        return;
      }

      const stream = window.localStream;

      const isSharingScreen = Boolean(stream && stream === window.screenStream);

      const isTrackEnabled = (tracks) => {
        return tracks.some(
          (track) => track.enabled && track.readyState === "live",
        );
      };

      const status = {
        micOn:
          !isSharingScreen && isTrackEnabled(stream?.getAudioTracks() || []),

        cameraOn:
          !isSharingScreen && isTrackEnabled(stream?.getVideoTracks() || []),

        screenSharing:
          isSharingScreen && isTrackEnabled(stream?.getVideoTracks() || []),
      };

      const currentStatus = JSON.stringify({
        socketId: socket.id,
        ...status,
      });

      // Status change nahi hua toh server ko dobara mat bhejo
      if (currentStatus === lastSentStatus) return;

      socket.emit("media-status", status);

      lastSentStatus = currentStatus;
    };

    publishMediaStatus();

    // Har 500ms mein local media track status check karna
    const interval = setInterval(publishMediaStatus, 500);

    // Meeting leave hone par interval clear karna
    return () => {
      clearInterval(interval);
    };
  }, [askForUsername]);

  // =====================================
  // CAMERA / MIC TOGGLES
  // =====================================

  // Handle video toggle
  const handleVideo = () => {
    const track = window.localStream && window.localStream.getVideoTracks()[0];

    if (!track) return;

    track.enabled = !track.enabled;

    setVideo(track.enabled);
  };

  // Handle audio toggle
  const handleAudio = () => {
    const track = window.localStream && window.localStream.getAudioTracks()[0];

    if (!track) return;

    track.enabled = !track.enabled;

    setAudio(track.enabled);
  };

  // Handle screen toggle
  const handleScreen = () => {
    setScreen(!screen);
  };

  // Handle chat toggle
  const handleChat = () => {
    const next = !showModal;

    // Chat aur participants panel ek saath open nahi honge
    setShowParticipants(false);

    setShowModal(next);

    showModalRef.current = next;

    // opening the chat clears the unread badge
    if (next) setNewMessages(0);
  };

  // =====================================
  // PARTICIPANTS PANEL
  // =====================================

  // Participants panel open aur close karna
  const handleParticipants = () => {
    const next = !showParticipants;

    setShowParticipants(next);

    if (next) {
      setShowModal(false);
      showModalRef.current = false;
    }
  };

  // Host ka selected action backend ko bhejna
  const performHostAction = (action, targetId) => {
    return new Promise((resolve, reject) => {
      const socket = socketRef.current;

      if (!socket?.connected) {
        reject(new Error("Meeting is disconnected"));
        return;
      }

      // Frontend par bhi host role check karna
      if (meetingIdentityRef.current?.role !== "host") {
        reject(new Error("Only the host can perform this action"));
        return;
      }

      socket.timeout(6000).emit(
        "host-action",
        {
          action,
          targetId,
        },
        (error, response) => {
          if (error) {
            reject(new Error("Server did not respond. Please try again."));

            return;
          }

          if (!response?.success) {
            reject(new Error(response?.message || "Action failed"));

            return;
          }

          resolve(response);
        },
      );
    });
  };

  // =====================================
  // SCREEN SHARING
  // =====================================

  let getDisplayMediaSuccess = (stream) => {
    try {
      window.localStream.getTracks().forEach((track) => track.stop());
    } catch (e) {
      console.log(e);
    }

    window.localStream = stream;

    // remember the screen stream so we can stop it when the button is clicked again
    window.screenStream = stream;

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }

    for (let id in connections) {
      if (id === socketIdRef.current) continue;

      // replace the existing video sender's track instead of adding a new one,
      // so the remote side keeps the same stream and doesn't freeze afterwards
      const screenTrack = stream.getVideoTracks()[0];

      const videoSender = connections[id]
        .getSenders()
        .find((s) => s.track && s.track.kind === "video");

      if (videoSender) {
        videoSender.replaceTrack(screenTrack).catch((e) => console.log(e));
      } else {
        connections[id].addTrack(screenTrack, stream);
      }

      connections[id]
        .createOffer()
        .then((description) => {
          connections[id]
            .setLocalDescription(description)
            .then(() => {
              socketRef.current?.emit(
                "signal",
                id,
                JSON.stringify({
                  sdp: connections[id].localDescription,
                }),
              );
            })
            .catch((e) => console.log(e));
        })
        .catch((e) => console.log(e));
    }

    stream.getTracks().forEach(
      (track) =>
        (track.onended = () => {
          // onended fires once per track; only handle it the first time
          if (window.localStream !== stream) return;

          window.screenStream = null;

          setScreen(false);

          try {
            let tracks = localVideoRef.current.srcObject.getTracks();

            tracks.forEach((track) => track.stop());
          } catch (e) {
            console.log(e);
          }

          // blacksilence stream for when user has no camera/mic
          let blackSilence = (...args) =>
            new MediaStream([black(...args), silence()]);

          window.localStream = blackSilence();

          if (localVideoRef.current) {
            localVideoRef.current.srcObject = window.localStream;
          }

          getUserMedia();
        }),
    );
  };

  let getDisplayMedia = async () => {
    const requestVersion = mediaRequestVersion.current;

    if (screen) {
      if (navigator.mediaDevices.getDisplayMedia) {
        navigator.mediaDevices
          .getDisplayMedia({
            video: true,
            audio: true,
          })
          .then((stream) => {
            if (requestVersion !== mediaRequestVersion.current) {
              stream.getTracks().forEach((track) => track.stop());
              return;
            }

            getDisplayMediaSuccess(stream);
          })
          .catch((error) => {
            if (requestVersion !== mediaRequestVersion.current) {
              return;
            }

            console.error("Error getting display media:", error);

            // Screen sharing cancel hone par button reset karna
            setScreen(false);
          });
      }
    } else {
      // button clicked again while sharing -> stop sharing and bring camera back
      if (window.screenStream && window.localStream === window.screenStream) {
        window.screenStream = null;

        getUserMedia();
      }
    }
  };

  useEffect(() => {
    if (screen !== undefined) {
      getDisplayMedia();
    }
  }, [screen]);

  // =====================================
  // REQUEST PERMISSION
  // =====================================

  // Camera, microphone, screen share aur connections release karna
  const cleanupMeeting = () => {
    mediaRequestVersion.current += 1;

    // close connections and socket on unmount
    Object.keys(connections).forEach((id) => {
      connections[id].close();

      delete connections[id];
    });

    Object.keys(pendingIce).forEach((id) => delete pendingIce[id]);

    if (socketRef.current) {
      socketRef.current.removeAllListeners();

      socketRef.current.disconnect();

      socketRef.current = null;
    }

    socketIdRef.current = null;
    meetingIdentityRef.current = null;
    joiningRef.current = false;

    // stop screen share (and any current stream) completely
    const streams = new Set([window.localStream, window.screenStream]);

    streams.forEach((stream) => {
      if (!stream) return;

      stream.getTracks().forEach((track) => {
        track.onended = null; // so the screen-share "ended" handler doesn't run

        track.stop();
      });
    });

    window.localStream = null;
    window.screenStream = null;

    // Silent audio fallback ke resources bhi release karna
    audioContextsRef.current.forEach((context) => {
      if (context.state !== "closed") {
        context.close().catch((error) => console.error(error));
      }
    });

    audioContextsRef.current.clear();

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }

    videoRef.current = [];
  };

  useEffect(() => {
    getPermission();

    return cleanupMeeting;
  }, []);

  // =====================================
  // RE-ATTACH LOCAL VIDEO (lobby <-> meeting)
  // =====================================

  useEffect(() => {
    if (localVideoRef.current && window.localStream) {
      localVideoRef.current.srcObject = window.localStream;
    }
  }, [askForUsername]);

  // =====================================
  // CONNECT BUTTON
  // =====================================

  const connect = async () => {
    console.log("Connect button clicked");

    // Authentication check complete hone se pehle meeting join nahi karna
    if (isChecking || authError || joiningRef.current || !askForUsername) {
      return;
    }

    if (!username.trim()) {
      alert("Please enter your username");
      return;
    }

    if (username.length > 80) {
      setJoinError("Display name must be 80 characters or fewer.");

      return;
    }

    joiningRef.current = true;

    setIsJoining(true);
    setJoinError("");

    const requestVersion = mediaRequestVersion.current;

    // Make sure camera/mic are available
    if (!window.localStream) {
      await getPermission();
    }

    if (requestVersion !== mediaRequestVersion.current) {
      return;
    }

    // Camera aur microphone ki actual track state maintain karna
    setVideo(window.localStream?.getVideoTracks()[0]?.enabled ?? false);

    setAudio(window.localStream?.getAudioTracks()[0]?.enabled ?? false);

    // Connect Socket.IO
    connectToSocketServer();

    // Lobby server se successful join confirmation ke baad hide hogi
  };

  // =====================================
  // BACK / END CALL
  // =====================================

  const goBack = () => {
    cleanupMeeting();

    setParticipants([]);
    setVideos([]);
    setShowParticipants(false);

    // clear chat for the next call
    setMessages([]);
    setNewMessages(0);

    // Previous behavior (removed):
    // go back to lobby with camera + mic on
    // get a fresh camera/mic stream for the lobby preview

    // Registered user dashboard aur guest landing page par jayega
    navigate(isAuthenticated ? "/home" : "/", {
      replace: true,
    });
  };

  // =====================================
  // PARTICIPANT IDENTITY
  // =====================================

  // Participant ka name aur role show karna
  const renderParticipantLabel = (socketId, isMe = false) => {
    const participant =
      participantById.get(socketId) ||
      (isMe ? meetingIdentityRef.current : null);

    const participantName = participant?.displayName || "Connecting...";

    const role = participant?.role;

    const roleClass =
      role === "host"
        ? styles.hostRole
        : role === "member"
          ? styles.memberRole
          : styles.guestRole;

    return (
      <>
        <div className={styles.participantName} title={participantName}>
          {participantName}
          {isMe ? " (You)" : ""}
        </div>

        {role && (
          <span className={`${styles.participantRole} ${roleClass}`}>
            {role.charAt(0).toUpperCase() + role.slice(1)}
          </span>
        )}
      </>
    );
  };

  // Camera off hone par video element ko remove kiye bina avatar show karna
  const renderCameraPlaceholder = (socketId, isMe = false) => {
    const participant = participantById.get(socketId);
    const cameraOff = isMe
      ? !video && !screen
      : participant?.cameraOn === false && !participant.screenSharing;

    if (!cameraOff) return null;

    const name = participant?.displayName || (isMe ? username : "Participant");

    return (
      <div className={styles.cameraOffAvatar} aria-hidden="true">
        <strong>{name.charAt(0).toUpperCase() || "?"}</strong>
        <span>Camera off</span>
      </div>
    );
  };

  // =====================================
  // COMPONENT
  // =====================================

  return (
    <div>
      {askForUsername ? (
        // LOBBY
        <div className={styles.lobbyContainer}>
          <header className={styles.lobbyHeader}>
            <Link
              to={isAuthenticated ? "/home" : "/"}
              className={styles.lobbyBrand}
            >
              <span className={styles.lobbyLogo}>
                <VideocamIcon />
              </span>
              <span>
                Call<strong>Sphere</strong>
              </span>
            </Link>

            {!isChecking && !authError && (
              <span className={styles.lobbyAccountType}>
                {isAuthenticated ? "Signed in" : "Guest mode"}
              </span>
            )}
          </header>

          <main className={styles.lobbyMain}>
            <div className={styles.lobbyCard}>
              <div className={styles.lobbyForm}>
                <span className={styles.lobbyEyebrow}>PRE-MEETING LOBBY</span>

                <div className={styles.lobbyMeetingCode}>
                  Meeting code: <strong>{meetingCode}</strong>
                </div>

                {isChecking ? (
                  <h2>Checking your account...</h2>
                ) : authError ? (
                  <p role="alert">{authError}</p>
                ) : isAuthenticated ? (
                  <>
                    <h2>Ready to join, {registeredName}?</h2>

                    <p>Check your camera and microphone before you join.</p>

                    {/* Registered user ki profile */}
                    <div className={styles.lobbyProfile}>
                      <Avatar
                        sx={{
                          bgcolor: "var(--primary-soft)",
                          color: "var(--primary)",
                          width: 48,
                          height: 48,
                        }}
                      >
                        {registeredName.charAt(0).toUpperCase()}
                      </Avatar>

                      <div>
                        <strong>{registeredName}</strong>

                        <span>Signed in as a registered user</span>
                      </div>
                    </div>

                    {/* Registered user apna meeting display name change kar sakta hai */}
                    <TextField
                      id="member-display-name"
                      label="Display name"
                      value={displayName}
                      onChange={(e) => setMemberDisplayName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") connect();
                      }}
                      variant="outlined"
                      fullWidth
                      autoComplete="nickname"
                      disabled={isJoining}
                      helperText="This name will be used for this meeting only."
                    />
                  </>
                ) : (
                  <>
                    <h2>Join as a guest</h2>

                    <p>Pick a name and check your camera before you join.</p>

                    {/* Guest user apna display name enter karega */}
                    <TextField
                      id="outlined-basic"
                      label="Display name"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") connect();
                      }}
                      variant="outlined"
                      fullWidth
                      autoComplete="nickname"
                      disabled={isJoining}
                    />
                  </>
                )}

                <Button
                  variant="contained"
                  size="large"
                  className={styles.lobbyJoinButton}
                  onClick={connect}
                  disabled={
                    isChecking || Boolean(authError) || !username || isJoining
                  }
                >
                  {isJoining ? "Joining..." : "Join meeting"}
                </Button>

                {joinError && (
                  <p
                    role="alert"
                    style={{
                      color: "var(--danger)",
                    }}
                  >
                    {joinError}
                  </p>
                )}

                {!isChecking && !authError && (
                  <p className={styles.lobbyNote}>
                    {isAuthenticated
                      ? "You are joining with your registered account."
                      : "Guest meetings are not saved to an account history."}
                  </p>
                )}
              </div>

              <div className={styles.lobbyPreview}>
                <div className={styles.lobbyVideoFrame}>
                  <video
                    ref={localVideoRef}
                    className={styles.lobbyVideo}
                    autoPlay
                    muted
                    playsInline
                  />

                  {(!video || !videoAvailable) && (
                    <div className={styles.lobbyCameraPlaceholder}>
                      <Avatar
                        sx={{
                          bgcolor: "var(--primary-soft)",
                          color: "var(--primary)",
                          width: 64,
                          height: 64,
                          fontSize: 28,
                        }}
                      >
                        {username ? (
                          username.charAt(0).toUpperCase()
                        ) : (
                          <PersonIcon />
                        )}
                      </Avatar>

                      <span>
                        {videoAvailable
                          ? "Camera is off"
                          : "Camera unavailable"}
                      </span>
                    </div>
                  )}

                  <span className={styles.lobbyPreviewLabel}>Your preview</span>
                </div>

                {/* Buttons under the video (lobby) */}
                <div className={styles.lobbyControls}>
                  <IconButton
                    onClick={handleVideo}
                    disabled={!videoAvailable}
                    aria-label={video ? "Turn camera off" : "Turn camera on"}
                    aria-pressed={video && videoAvailable}
                    className={
                      video && videoAvailable
                        ? styles.lobbyControl
                        : styles.lobbyControlOff
                    }
                  >
                    {video && videoAvailable ? (
                      <VideocamIcon />
                    ) : (
                      <VideocamOffIcon />
                    )}
                  </IconButton>

                  <IconButton
                    onClick={handleAudio}
                    disabled={!audioAvailable}
                    aria-label={audio ? "Mute microphone" : "Unmute microphone"}
                    aria-pressed={audio && audioAvailable}
                    className={
                      audio && audioAvailable
                        ? styles.lobbyControl
                        : styles.lobbyControlOff
                    }
                  >
                    {audio && audioAvailable ? <MicIcon /> : <MicOffIcon />}
                  </IconButton>
                </div>

                <p className={styles.lobbyPreviewHint}>
                  Only you can see this preview before joining.
                </p>
              </div>
            </div>
          </main>
        </div>
      ) : (
        // MEETING: video stage on the left, chat panel on the right
        <div className={styles.meetVideoContainer}>
          <div className={styles.stage}>
            <header className={styles.meetingHeader}>
              <div className={styles.meetingHeaderBrand}>
                <span className={styles.lobbyLogo}>
                  <VideocamIcon />
                </span>
                <span>
                  Call<strong>Sphere</strong>
                </span>
              </div>
              <div className={styles.meetingHeaderInfo}>
                <span>{participants.length} participants</span>
                <span className={styles.meetingHeaderCode} title={meetingCode}>
                  {meetingCode}
                </span>
              </div>
            </header>
            {/* Other users' videos */}
            <div className={styles.conferenceView}>
              {videos.length === 0 && (
                <div className={styles.emptyState}>
                  <h3>Waiting for others to join</h3>

                  <span>Share this page link so they can enter the call.</span>
                </div>
              )}

              {videos.map((video) => (
                <div key={video.socketId} className={styles.participantTile}>
                  <video
                    data-socket={video.socketId}
                    autoPlay
                    playsInline
                    ref={(videoElement) => {
                      if (
                        videoElement &&
                        video.stream &&
                        videoElement.srcObject !== video.stream
                      ) {
                        videoElement.srcObject = video.stream;
                      }
                    }}
                  />

                  {renderCameraPlaceholder(video.socketId)}

                  {/* Remote participant ka name aur role */}
                  {renderParticipantLabel(video.socketId)}
                </div>
              ))}
            </div>

            {/* My own video (bottom left) */}
            <div className={styles.localParticipantTile}>
              <video
                className={styles.meetUserVideo}
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
              />

              {renderCameraPlaceholder(socketIdRef.current, true)}

              {/* Apna meeting name aur role */}
              {renderParticipantLabel(socketIdRef.current, true)}
            </div>

            {/* Buttons (bottom center) */}
            <div className={styles.buttonContainers}>
              {/* Camera control */}
              <IconButton
                onClick={handleVideo}
                className={`${styles.controlBtn} ${
                  video ? "" : styles.controlOff
                }`}
                title={video ? "Turn camera off" : "Turn camera on"}
                aria-label="Toggle camera"
                aria-pressed={video}
              >
                {video === true ? <VideocamIcon /> : <VideocamOffIcon />}
              </IconButton>

              {/* Microphone control */}
              <IconButton
                onClick={handleAudio}
                className={`${styles.controlBtn} ${
                  audio ? "" : styles.controlOff
                }`}
                title={audio ? "Mute microphone" : "Unmute microphone"}
                aria-label="Toggle microphone"
                aria-pressed={audio}
              >
                {audio === true ? <MicIcon /> : <MicOffIcon />}
              </IconButton>

              {/* Screen sharing control */}
              {screenAvailable === true ? (
                <IconButton
                  onClick={handleScreen}
                  className={`${styles.controlBtn} ${screen ? styles.activeParticipantsButton : ""}`}
                  aria-pressed={screen}
                  title={screen ? "Stop screen sharing" : "Share screen"}
                  aria-label="Toggle screen sharing"
                >
                  {screen === true ? (
                    <StopScreenShareIcon />
                  ) : (
                    <ScreenShareIcon />
                  )}
                </IconButton>
              ) : (
                <></>
              )}

              {/* View all meeting participants */}
              <Badge
                badgeContent={participants.length}
                max={1000}
                color="primary"
              >
                <IconButton
                  onClick={handleParticipants}
                  className={`${styles.controlBtn} ${
                    showParticipants ? styles.activeParticipantsButton : ""
                  }`}
                  title="View participants"
                  aria-label={`View participants (${participants.length})`}
                  aria-expanded={showParticipants}
                >
                  <GroupsIcon />
                </IconButton>
              </Badge>

              {/* Chat control */}
              <Badge badgeContent={newMessages} max={999} color="warning">
                <IconButton
                  onClick={handleChat}
                  className={`${styles.controlBtn} ${showModal ? styles.activeParticipantsButton : ""}`}
                  aria-expanded={showModal}
                  title="Chat"
                  aria-label="Toggle chat"
                >
                  <ChatIcon />
                </IconButton>
              </Badge>

              {/* Leave meeting control */}
              <IconButton
                onClick={goBack}
                className={styles.endCallBtn}
                aria-label="Leave meeting"
                title="Leave meeting"
              >
                <CallEndIcon />
              </IconButton>
            </div>
          </div>

          {/* Participants panel */}
          {showParticipants && (
            <ParticipantsPanel
              participants={participants}
              currentSocketId={socketIdRef.current}
              onClose={() => setShowParticipants(false)}
              onHostAction={performHostAction}
            />
          )}

          {showModal ? (
            <div className={styles.chatRoom}>
              <div className={styles.chatContainer}>
                <div className={styles.chatHeader}>
                  <span>Meeting chat</span>
                  <button
                    type="button"
                    className={styles.panelCloseButton}
                    onClick={handleChat}
                    aria-label="Close chat"
                  >
                    ×
                  </button>
                </div>

                {/* messages: oldest on top, newest at the bottom */}
                <div className={styles.chattingArea}>
                  {messages.length === 0 && (
                    <div className={styles.chatEmpty}>
                      No messages yet. Say hello!
                    </div>
                  )}

                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`${styles.msgRow} ${
                        msg.mine ? styles.msgMine : styles.msgOther
                      }`}
                    >
                      {/* profile picture, or a demo user icon if none */}
                      <Avatar
                        src={msg.profilePic || undefined}
                        alt={msg.sender}
                        sx={{
                          width: 32,
                          height: 32,
                          bgcolor: "var(--primary-soft)",
                          color: "var(--primary)",
                        }}
                      >
                        <PersonIcon fontSize="small" />
                      </Avatar>

                      <div className={styles.msgBubble}>
                        <div className={styles.msgSender}>
                          {msg.mine ? `${msg.sender} (You)` : msg.sender}
                        </div>

                        <div className={styles.msgText}>{msg.text}</div>

                        <span className={styles.msgTime}>
                          {formatTime(msg.time)}
                        </span>
                      </div>
                    </div>
                  ))}

                  <div ref={chatEndRef} />
                </div>

                {/* text box at the bottom */}
                <div className={styles.chatInputBar}>
                  <TextField
                    id="standard-basic"
                    label="Type a message"
                    variant="outlined"
                    size="small"
                    multiline
                    maxRows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={handleChatKeyDown}
                    sx={{
                      "& .MuiInputBase-root": {
                        color: "var(--text-primary)",
                      },

                      "& textarea": {
                        color: "var(--text-primary)",
                        caretColor: "var(--text-primary)",
                      },

                      "& .MuiInputLabel-root": {
                        color: "var(--text-secondary)",
                      },

                      "& .MuiInputLabel-root.Mui-focused": {
                        color: "var(--primary)",
                      },

                      "& .MuiOutlinedInput-notchedOutline": {
                        borderColor: "var(--border)",
                      },

                      "&:hover .MuiOutlinedInput-notchedOutline": {
                        borderColor: "var(--primary)",
                      },
                    }}
                  />

                  <IconButton
                    onClick={sendMessage}
                    disabled={!message.trim()}
                    style={{
                      color: message.trim()
                        ? "var(--primary)"
                        : "var(--text-secondary)",
                    }}
                    aria-label="Send message"
                  >
                    <SendIcon />
                  </IconButton>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

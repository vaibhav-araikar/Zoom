import React, { useState } from "react";
import { Avatar, Button, IconButton } from "@mui/material";

import CloseIcon from "@mui/icons-material/Close";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";
import PersonRemoveIcon from "@mui/icons-material/PersonRemove";
import GroupsIcon from "@mui/icons-material/Groups";

import styles from "../styles/videoComponent.module.css";

export default function ParticipantsPanel({
  participants,
  currentSocketId,
  onClose,
  onHostAction,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Current participant ki identity find karna
  const currentParticipant = participants.find(
    (participant) => participant.socketId === currentSocketId,
  );

  // Sirf actual host ko controls show karna
  const isHost = currentParticipant?.role === "host";

  // Host ko sabse pehle, phir members aur guests show karna
  const roleOrder = {
    host: 0,
    member: 1,
    guest: 2,
  };

  const sortedParticipants = [...participants].sort(
    (a, b) => (roleOrder[a.role] ?? 3) - (roleOrder[b.role] ?? 3),
  );

  // Role ke according CSS class return karna
  const getRoleClass = (role) => {
    if (role === "host") {
      return styles.hostRole;
    }

    if (role === "member") {
      return styles.memberRole;
    }

    return styles.guestRole;
  };

  // Host actions execute karna
  const handleAction = async (action, participant) => {
    if (!isHost || loading) return;

    if (action === "remove-participant") {
      const confirmed = window.confirm(
        `Remove ${participant.displayName} from the meeting?`,
      );

      if (!confirmed) return;
    }

    if (action === "end-meeting") {
      const confirmed = window.confirm("End this meeting for everyone?");

      if (!confirmed) return;
    }

    setLoading(true);
    setError("");

    try {
      await onHostAction(action, participant?.socketId);
    } catch (error) {
      setError(error.message || "Unable to perform action");
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside className={`${styles.chatRoom} ${styles.participantsPanel}`}>
      {/* Participants panel header */}
      <div className={styles.participantsHeader}>
        <div className={styles.participantsHeading}>
          <GroupsIcon />

          <div>
            <h3>Participants</h3>

            <span>{participants.length} in meeting</span>
          </div>
        </div>

        <IconButton
          onClick={onClose}
          aria-label="Close participants"
          sx={{ color: "#8f98b8" }}
        >
          <CloseIcon />
        </IconButton>
      </div>

      {/* Current user role information */}
      <div className={styles.participantsSummary}>
        {isHost
          ? "You are hosting this meeting."
          : "View everyone in this meeting."}
      </div>

      {/* All participants */}
      <div className={styles.participantsList}>
        {sortedParticipants.length === 0 && (
          <p className={styles.participantsEmpty}>
            Waiting for participants...
          </p>
        )}

        {sortedParticipants.map((participant) => {
          const isMe = participant.socketId === currentSocketId;

          const canControl = isHost && !isMe && participant.role !== "host";

          // Media status server se receive hua hai ya nahi
          const micStatusUnknown = typeof participant.micOn !== "boolean";

          const cameraStatusUnknown = typeof participant.cameraOn !== "boolean";

          return (
            <div
              key={participant.socketId}
              className={styles.participantListCard}
            >
              <div className={styles.participantListRow}>
                <Avatar
                  sx={{
                    width: 40,
                    height: 40,
                    bgcolor:
                      participant.role === "host"
                        ? "#b45309"
                        : participant.role === "member"
                          ? "#6366f1"
                          : "#475569",
                  }}
                >
                  {participant.displayName.charAt(0).toUpperCase()}
                </Avatar>

                <div className={styles.participantListInfo}>
                  <strong title={participant.displayName}>
                    {participant.displayName}
                    {isMe ? " (You)" : ""}
                  </strong>

                  <span
                    className={`${styles.listRoleBadge} ${getRoleClass(
                      participant.role,
                    )}`}
                  >
                    {participant.role.charAt(0).toUpperCase() +
                      participant.role.slice(1)}
                  </span>
                </div>

                {/* Microphone and camera status */}
                <div className={styles.participantMediaStatus}>
                  <span
                    title={
                      micStatusUnknown
                        ? "Microphone status unknown"
                        : participant.micOn
                          ? "Microphone on"
                          : "Microphone muted"
                    }
                    className={
                      micStatusUnknown
                        ? styles.mediaUnknown
                        : participant.micOn
                          ? styles.mediaOn
                          : styles.mediaOff
                    }
                  >
                    {micStatusUnknown ? (
                      <span
                        title="Microphone status unknown"
                        style={{ fontWeight: 700, fontSize: 18 }}
                      >
                        ?
                      </span>
                    ) : participant.micOn ? (
                      <MicIcon fontSize="small" />
                    ) : (
                      <MicOffIcon fontSize="small" />
                    )}
                  </span>

                  <span
                    title={
                      cameraStatusUnknown
                        ? "Camera status unknown"
                        : participant.cameraOn
                          ? "Camera on"
                          : "Camera off"
                    }
                    className={
                      cameraStatusUnknown
                        ? styles.mediaUnknown
                        : participant.cameraOn
                          ? styles.mediaOn
                          : styles.mediaOff
                    }
                  >
                    {cameraStatusUnknown ? (
                      <span
                        title="Camera status unknown"
                        style={{ fontWeight: 700, fontSize: 18 }}
                      >
                        ?
                      </span>
                    ) : participant.cameraOn ? (
                      <VideocamIcon fontSize="small" />
                    ) : (
                      <VideocamOffIcon fontSize="small" />
                    )}
                  </span>
                </div>
              </div>

              {/* Screen sharing information */}
              {participant.screenSharing && (
                <div className={styles.sharingStatus}>
                  <ScreenShareIcon fontSize="small" />
                  Sharing screen
                </div>
              )}

              {/* Individual host controls */}
              {canControl && (
                <div className={styles.individualHostControls}>
                  <IconButton
                    title="Mute microphone"
                    aria-label={`Mute ${participant.displayName}`}
                    disabled={loading || participant.micOn !== true}
                    onClick={() => handleAction("mute-mic", participant)}
                  >
                    <MicOffIcon fontSize="small" />
                  </IconButton>

                  <IconButton
                    title="Turn off camera"
                    aria-label={`Turn off camera for ${participant.displayName}`}
                    disabled={loading || participant.cameraOn !== true}
                    onClick={() => handleAction("stop-video", participant)}
                  >
                    <VideocamOffIcon fontSize="small" />
                  </IconButton>

                  <IconButton
                    title="Remove participant"
                    aria-label={`Remove ${participant.displayName}`}
                    disabled={loading}
                    onClick={() =>
                      handleAction("remove-participant", participant)
                    }
                    sx={{
                      color: "#f87171 !important",
                    }}
                  >
                    <PersonRemoveIcon fontSize="small" />
                  </IconButton>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {error && (
        <p className={styles.participantsError} role="alert">
          {error}
        </p>
      )}

      {/* Controls available only to host */}
      {isHost && (
        <div className={styles.hostControls}>
          <h4>Host Controls</h4>

          <Button
            fullWidth
            variant="outlined"
            startIcon={<MicOffIcon />}
            disabled={loading}
            onClick={() => handleAction("mute-all")}
          >
            Mute All Participants
          </Button>

          <Button
            fullWidth
            variant="contained"
            color="error"
            disabled={loading}
            onClick={() => handleAction("end-meeting")}
          >
            End Meeting for Everyone
          </Button>
        </div>
      )}
    </aside>
  );
}

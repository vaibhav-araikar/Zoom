import React, { useEffect, useMemo, useRef, useState } from "react";

import {
  Avatar,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  Divider,
} from "@mui/material";

import CloseIcon from "@mui/icons-material/Close";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";
import PersonRemoveIcon from "@mui/icons-material/PersonRemove";
import GroupsIcon from "@mui/icons-material/Groups";

import styles from "../styles/videoComponent.module.css";
import panel from "../styles/participants.module.css";

const PAGE_SIZE = 25;
const HOLD_TIME = 500; // Mobile long press: 500 milliseconds

const roleOrder = {
  host: 0,
  member: 1,
  guest: 2,
};

const getName = (participant) => participant.displayName || "Participant";

// Role ke according CSS class return karna
const getRoleClass = (role) => {
  if (role === "host") return styles.hostRole;
  if (role === "member") return styles.memberRole;

  return styles.guestRole;
};

// Media status server se receive hua hai ya nahi
function MediaStatus({ value, type }) {
  const unknown = typeof value !== "boolean";

  const label = type === "mic" ? "Microphone" : "Camera";

  const status = unknown ? "unknown" : value ? "on" : "off";

  const statusClass = unknown
    ? styles.mediaUnknown
    : value
      ? styles.mediaOn
      : styles.mediaOff;

  return (
    <span
      className={statusClass}
      title={`${label}: ${status}`}
      role="img"
      aria-label={`${label}: ${status}`}
    >
      {unknown ? (
        <strong className={panel.unknown}>?</strong>
      ) : type === "mic" ? (
        value ? (
          <MicIcon fontSize="small" />
        ) : (
          <MicOffIcon fontSize="small" />
        )
      ) : value ? (
        <VideocamIcon fontSize="small" />
      ) : (
        <VideocamOffIcon fontSize="small" />
      )}
    </span>
  );
}

// Single participant row: desktop click, mobile hold or tap the menu area.
function ParticipantRow({ participant, isMe, canControl, onOpenMenu }) {
  const holdTimer = useRef(null);
  const startPoint = useRef(null);
  const longPressOpened = useRef(false);

  const name = getName(participant);

  const cancelHold = () => {
    clearTimeout(holdTimer.current);

    holdTimer.current = null;
    startPoint.current = null;
  };

  // Row unmount hone par timer clear karna
  useEffect(() => {
    return () => clearTimeout(holdTimer.current);
  }, []);

  // Mobile par long press detect karna
  const startHold = (event) => {
    longPressOpened.current = false;

    cancelHold();

    if (!canControl || event.pointerType !== "touch") {
      return;
    }

    const row = event.currentTarget;

    startPoint.current = {
      x: event.clientX,
      y: event.clientY,
    };

    holdTimer.current = setTimeout(() => {
      holdTimer.current = null;
      startPoint.current = null;

      if (!row.isConnected) return;

      longPressOpened.current = true;

      onOpenMenu(row, participant.socketId);
    }, HOLD_TIME);
  };

  // User scroll kar raha hai toh long press cancel karna
  const moveHold = (event) => {
    const point = startPoint.current;

    if (!point) return;

    if (
      Math.abs(event.clientX - point.x) > 10 ||
      Math.abs(event.clientY - point.y) > 10
    ) {
      cancelHold();
    }
  };

  const content = (
    <>
      <Avatar
        component="span"
        className={panel.avatar}
        sx={{
          bgcolor:
            participant.role === "host"
              ? "var(--primary, #ff9839)"
              : "var(--primary-soft, #352416)",

          color:
            participant.role === "host"
              ? "var(--text-on-primary, #080808)"
              : "var(--primary, #ff9839)",
        }}
      >
        {name.charAt(0).toUpperCase()}
      </Avatar>

      <span className={panel.identity}>
        <strong className={panel.name} title={name}>
          {name}
          {isMe ? " (You)" : ""}
        </strong>

        <span className={`${panel.role} ${getRoleClass(participant.role)}`}>
          {participant.role || "unknown"}
        </span>
      </span>

      {/* Microphone and camera status */}
      <span className={panel.media}>
        {/* Screen sharing information */}
        {participant.screenSharing && (
          <span
            className={panel.sharing}
            role="img"
            aria-label="Sharing screen"
            title="Sharing screen"
          >
            <ScreenShareIcon fontSize="small" />
          </span>
        )}

        <MediaStatus value={participant.micOn} type="mic" />

        <MediaStatus value={participant.cameraOn} type="camera" />
      </span>
    </>
  );

  // Individual host controls: one menu instead of three buttons per participant.
  // Non-hosts and the host's own row are read-only.
  if (!canControl) {
    return <div className={panel.row}>{content}</div>;
  }

  return (
    <button
      type="button"
      className={`${panel.row} ${panel.actionRow}`}
      aria-label={`Manage ${name}. Microphone ${
        typeof participant.micOn !== "boolean"
          ? "unknown"
          : participant.micOn
            ? "on"
            : "off"
      }. Camera ${
        typeof participant.cameraOn !== "boolean"
          ? "unknown"
          : participant.cameraOn
            ? "on"
            : "off"
      }.`}
      aria-haspopup="menu"
      onPointerDown={startHold}
      onPointerMove={moveHold}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      onPointerLeave={cancelHold}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => {
        // Long press already menu open kar chuka hai; duplicate click ignore karo.
        if (longPressOpened.current && event.detail !== 0) {
          longPressOpened.current = false;
          return;
        }

        longPressOpened.current = false;

        onOpenMenu(event.currentTarget, participant.socketId);
      }}
    >
      {content}

      <span className={panel.more} aria-hidden="true">
        ⋮
      </span>
    </button>
  );
}

// =====================================
// MAIN PARTICIPANTS PANEL
// =====================================

export default function ParticipantsPanel({
  participants,
  currentSocketId,
  onClose,
  onHostAction,
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [menu, setMenu] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [confirmation, setConfirmation] = useState(null);

  const listRef = useRef(null);
  const actionPending = useRef(false);

  // Current participant ki identity find karna
  const currentParticipant = participants.find(
    (participant) => participant.socketId === currentSocketId,
  );

  // Sirf actual host ko controls show karna
  const isHost = currentParticipant?.role === "host";

  // Host ko sabse pehle, phir members aur guests show karna
  const sortedParticipants = useMemo(() => {
    const query = search.trim().toLowerCase();

    return participants
      .filter((participant) => {
        const matchesName = getName(participant).toLowerCase().includes(query);

        let matchesFilter = true;

        if (["host", "member", "guest"].includes(filter)) {
          matchesFilter = participant.role === filter;
        } else if (filter === "mic-on") {
          matchesFilter = participant.micOn === true;
        } else if (filter === "camera-on") {
          matchesFilter = participant.cameraOn === true;
        } else if (filter === "sharing") {
          matchesFilter = participant.screenSharing === true;
        }

        return matchesName && matchesFilter;
      })
      .sort((a, b) => {
        const difference = (roleOrder[a.role] ?? 3) - (roleOrder[b.role] ?? 3);

        return difference || getName(a).localeCompare(getName(b));
      });
  }, [participants, search, filter]);

  // Pagination: pehle search poori list par, phir sirf 25 rows render karna.
  const totalPages = Math.max(
    1,
    Math.ceil(sortedParticipants.length / PAGE_SIZE),
  );

  const currentPage = Math.min(page, totalPages);

  const start = (currentPage - 1) * PAGE_SIZE;

  const visibleParticipants = sortedParticipants.slice(
    start,
    start + PAGE_SIZE,
  );

  // Participant leave hone par page number valid rakhna
  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  // Page ya search change hone par list top se show karna
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = 0;
    }
  }, [currentPage, search, filter]);

  // Feedback automatically hide karna, panel mein space bachane ke liye.
  useEffect(() => {
    if (!notice) return;

    const timer = setTimeout(() => {
      setNotice("");
    }, 3000);

    return () => clearTimeout(timer);
  }, [notice]);

  // Menu mein hamesha latest server participant object use karna.
  const selectedParticipant = participants.find(
    (participant) => participant.socketId === menu?.participantId,
  );

  // Check karna ki host is participant ko control kar sakta hai ya nahi
  const canManage = (participant) => {
    return Boolean(
      isHost &&
      participant &&
      participant.socketId !== currentSocketId &&
      participant.role !== "host",
    );
  };

  const menuIsBulk = menu?.participantId === null;

  const menuOpen = Boolean(
    menu && isHost && (menuIsBulk || canManage(selectedParticipant)),
  );

  // Participant leave kare ya host permission change ho toh stale menu close karna.
  useEffect(() => {
    if (menu && (!menuOpen || !menu.anchor.isConnected)) {
      setMenu(null);
    }

    if (!isHost) {
      setConfirmation(null);
    }
  }, [menu, menuOpen, isHost, participants, currentPage, search, filter]);

  const openMenu = (anchor, participantId = null) => {
    if (!isHost || actionPending.current) {
      return;
    }

    setMenu({
      anchor,
      participantId,
    });
  };

  // =====================================
  // HOST ACTIONS
  // =====================================

  // Host actions execute karna
  const handleAction = async (action, participantId, confirmed = false) => {
    if (!isHost || actionPending.current) return;

    setMenu(null);
    setError("");
    setNotice("");

    const individual = [
      "mute-mic",
      "stop-video",
      "remove-participant",
    ].includes(action);

    const target = participants.find((item) => item.socketId === participantId);

    // Participant abhi meeting mein present hai ya nahi
    if (individual && !canManage(target)) {
      setError("This participant is no longer available.");

      return;
    }

    // Already muted microphone ko dobara mute nahi karna
    if (action === "mute-mic" && target.micOn !== true) {
      return;
    }

    // Camera already off hai ya screen sharing active hai
    if (
      action === "stop-video" &&
      (target.cameraOn !== true || target.screenSharing)
    ) {
      return;
    }

    // Destructive host actions ke liye themed confirmation dialog
    if (
      !confirmed &&
      ["remove-participant", "mute-all", "end-meeting"].includes(action)
    ) {
      setConfirmation({
        action,
        participantId,
        name: target ? getName(target) : "",
      });

      return;
    }

    actionPending.current = true;

    setLoading(true);

    try {
      // Existing Socket.IO handler; backend must authorize every action.
      await onHostAction(action, individual ? participantId : undefined);

      setNotice("Host action accepted by the server.");
    } catch (error) {
      setError(error.message || "Unable to perform action");
    } finally {
      actionPending.current = false;

      setLoading(false);
    }
  };

  // Confirmation dialog heading
  const confirmationTitle =
    confirmation?.action === "end-meeting"
      ? "End meeting for everyone?"
      : confirmation?.action === "mute-all"
        ? "Mute all participants?"
        : "Remove participant?";

  // Confirmation dialog description
  const confirmationText =
    confirmation?.action === "end-meeting"
      ? "Everyone will be disconnected from this meeting."
      : confirmation?.action === "mute-all"
        ? "Send a mute request to all other participants."
        : `Remove ${
            confirmation?.name || "this participant"
          } from the meeting?`;

  const confirmationButton =
    confirmation?.action === "end-meeting"
      ? "End meeting"
      : confirmation?.action === "mute-all"
        ? "Mute all"
        : "Remove";

  return (
    <aside
      className={`${styles.chatRoom} ${styles.participantsPanel} ${panel.panel}`}
      aria-label="Participants"
    >
      {/* Participants panel header */}
      <div className={panel.header}>
        <GroupsIcon className={panel.headerIcon} />

        <div className={panel.heading}>
          <h3>Participants</h3>

          <span>
            {participants.length} in meeting
            {isHost ? " · You are host" : ""}
          </span>
        </div>

        <IconButton
          onClick={onClose}
          aria-label="Close participants"
          className={panel.close}
        >
          <CloseIcon />
        </IconButton>
      </div>

      {/* Current user role information */}
      <div className={panel.tools}>
        {/* Search Participants */}
        <div className={panel.searchBox}>
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <circle cx="10.5" cy="10.5" r="6.5" />

            <path d="m16 16 5 5" />
          </svg>

          <input
            type="search"
            placeholder="Search participants"
            aria-label="Search participants"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
              setMenu(null);
            }}
          />
        </div>

        {/* Participant Filters */}
        <div className={panel.filterLine}>
          <select
            aria-label="Filter participants"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setPage(1);
              setMenu(null);
            }}
          >
            <option value="all">All participants</option>

            <option value="host">Host</option>

            <option value="member">Members</option>

            <option value="guest">Guests</option>

            <option value="mic-on">Microphone on</option>

            <option value="camera-on">Camera on</option>

            <option value="sharing">Sharing screen</option>
          </select>

          <span aria-live="polite">{sortedParticipants.length} found</span>
        </div>

        {isHost && (
          <p className={panel.hint}>
            Click a member, or hold on mobile, to manage.
          </p>
        )}
      </div>

      {/* All participants */}
      <div className={panel.list} ref={listRef}>
        {visibleParticipants.length === 0 && (
          <p className={panel.empty}>
            {participants.length
              ? "No matching participants."
              : "Waiting for participants..."}
          </p>
        )}

        {visibleParticipants.map((participant) => (
          <ParticipantRow
            key={participant.socketId}
            participant={participant}
            isMe={participant.socketId === currentSocketId}
            canControl={canManage(participant)}
            onOpenMenu={openMenu}
          />
        ))}
      </div>

      {/* Only 25 rows are rendered at a time */}
      {totalPages > 1 && (
        <div className={panel.pagination}>
          <button
            type="button"
            disabled={currentPage === 1}
            aria-label="Previous page"
            onClick={() => {
              setMenu(null);
              setPage(currentPage - 1);
            }}
          >
            ‹
          </button>

          <div className={panel.pageInfo}>
            <span>
              {start + 1}–
              {Math.min(start + PAGE_SIZE, sortedParticipants.length)} of{" "}
              {sortedParticipants.length}
            </span>

            <select
              value={currentPage}
              aria-label="Jump to participant page"
              onChange={(event) => {
                setMenu(null);

                setPage(Number(event.target.value));
              }}
            >
              {Array.from({ length: totalPages }, (_, index) => (
                <option key={index + 1} value={index + 1}>
                  Page {index + 1} of {totalPages}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={currentPage === totalPages}
            aria-label="Next page"
            onClick={() => {
              setMenu(null);
              setPage(currentPage + 1);
            }}
          >
            ›
          </button>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <p className={panel.error} role="alert">
          {error}
        </p>
      )}

      {/* Success Message */}
      {notice && (
        <p className={panel.notice} role="status">
          {notice}
        </p>
      )}

      {/* Controls available only to host */}
      {isHost && (
        <div className={panel.footer}>
          <button
            type="button"
            className={panel.hostTools}
            aria-haspopup="menu"
            disabled={loading}
            onClick={(event) => openMenu(event.currentTarget)}
          >
            <GroupsIcon fontSize="small" />

            {loading ? "Working..." : "Host controls"}

            <span aria-hidden="true">⋮</span>
          </button>
        </div>
      )}

      {/* One shared menu for all participants and bulk actions */}
      <Menu
        className={panel.actionMenu}
        anchorEl={menu?.anchor || null}
        open={menuOpen}
        onClose={() => setMenu(null)}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
      >
        <li className={panel.menuHeading} role="presentation">
          {menuIsBulk
            ? "Meeting controls"
            : selectedParticipant
              ? getName(selectedParticipant)
              : "Participant"}
        </li>

        <Divider />

        {menuIsBulk
          ? [
              <MenuItem
                key="mute-all"
                disabled={loading}
                onClick={() => handleAction("mute-all")}
              >
                <ListItemIcon>
                  <MicOffIcon fontSize="small" />
                </ListItemIcon>
                Mute all participants
              </MenuItem>,

              <MenuItem
                key="end"
                className={panel.dangerItem}
                disabled={loading}
                onClick={() => handleAction("end-meeting")}
              >
                <ListItemIcon>
                  <VideocamOffIcon fontSize="small" />
                </ListItemIcon>
                End meeting for everyone
              </MenuItem>,
            ]
          : [
              <MenuItem
                key="mute"
                disabled={loading || selectedParticipant?.micOn !== true}
                onClick={() =>
                  handleAction("mute-mic", selectedParticipant?.socketId)
                }
              >
                <ListItemIcon>
                  <MicOffIcon fontSize="small" />
                </ListItemIcon>
                Mute microphone
              </MenuItem>,

              <MenuItem
                key="video"
                disabled={
                  loading ||
                  selectedParticipant?.cameraOn !== true ||
                  selectedParticipant?.screenSharing
                }
                onClick={() =>
                  handleAction("stop-video", selectedParticipant?.socketId)
                }
              >
                <ListItemIcon>
                  <VideocamOffIcon fontSize="small" />
                </ListItemIcon>
                Turn off camera
              </MenuItem>,

              <MenuItem
                key="remove"
                className={panel.dangerItem}
                disabled={loading}
                onClick={() =>
                  handleAction(
                    "remove-participant",
                    selectedParticipant?.socketId,
                  )
                }
              >
                <ListItemIcon>
                  <PersonRemoveIcon fontSize="small" />
                </ListItemIcon>
                Remove from meeting
              </MenuItem>,
            ]}
      </Menu>

      {/* Host action confirmation */}
      <Dialog
        className={styles.hostConfirmDialog}
        open={Boolean(confirmation && isHost)}
        onClose={() => setConfirmation(null)}
        fullWidth
        maxWidth="xs"
        aria-labelledby="host-confirm-title"
        aria-describedby="host-confirm-description"
      >
        <DialogTitle id="host-confirm-title">{confirmationTitle}</DialogTitle>

        <DialogContent>
          <p id="host-confirm-description">{confirmationText}</p>
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setConfirmation(null)} autoFocus>
            Cancel
          </Button>

          <Button
            variant="contained"
            color={confirmation?.action === "mute-all" ? "primary" : "error"}
            disabled={loading}
            onClick={() => {
              const selected = confirmation;

              setConfirmation(null);

              if (selected) {
                void handleAction(
                  selected.action,
                  selected.participantId,
                  true,
                );
              }
            }}
          >
            {confirmationButton}
          </Button>
        </DialogActions>
      </Dialog>
    </aside>
  );
}

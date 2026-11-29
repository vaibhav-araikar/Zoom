import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "../App.css";
import "./home.css";

import {
  VideoCall,
  Add,
  History,
  CalendarMonth,
  Logout,
  Videocam,
  Settings,
  KeyboardArrowDown,
} from "@mui/icons-material";

import {
  Menu,
  MenuItem,
  Divider,
  ListItemIcon,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from "@mui/material";

import withAuth from "../utils/withAuth";
import { AuthContext } from "../contexts/AuthContext";

function HomeComponent() {
  const navigate = useNavigate();

  const [meetingCode, setMeetingCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Profile menu open aur close karne ke liye
  const [profileMenu, setProfileMenu] = useState(null);

  // Settings dialog open aur close karne ke liye
  const [settingsOpen, setSettingsOpen] = useState(false);

  const meetingInput = useRef(null);

  // Account name edit karne ke liye
  const [updatedName, setUpdatedName] = useState("");

  // Profile save hone tak loading show karna
  const [profileLoading, setProfileLoading] = useState(false);

  // Profile update ka error show karna
  const [profileError, setProfileError] = useState("");

  // let roomId = "123456"; // Replace with actual room ID

  const { userData, handleLogout, updateUserProfile, createMeeting } =
    React.useContext(AuthContext);

  const userName = userData?.name || "User";

  // Join a meeting using meeting code
  // Join a meeting using meeting code
  const handleJoinVideoCall = (code) => {
    const validCode = code.trim();

    setError("");

    if (!validCode) {
      setError("Please enter a meeting code");
      return;
    }

    const reservedCodes = [
      "home",
      "auth",
      "login",
      "register",
      "history",
      "forgot-password",
    ];

    if (
      !/^[a-zA-Z0-9_-]+$/.test(validCode) ||
      reservedCodes.includes(validCode.toLowerCase())
    ) {
      setError("Please enter a valid meeting code");
      return;
    }

    // Sirf meeting lobby open karna, history abhi save nahi hogi
    navigate(`/${validCode}`);
  };

  // let handleJoinVideoCall = async () => {
  //   await navigate(`${meetingCode}`);
  // };

  // Generate a unique meeting code
  // Generate a unique meeting code
  const handleNewMeeting = async () => {
    if (loading) return;

    setLoading(true);
    setError("");

    try {
      // Backend meeting create karke owner save karega
      const newMeetingCode = await createMeeting();

      navigate(`/${newMeetingCode}`);
    } catch (error) {
      console.error("Create meeting error:", error.message);

      setError(
        error.response?.data?.message ||
          "Unable to create meeting. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  // Logout the current user
  // Logout the current user
  const logoutUser = async () => {
    try {
      await handleLogout();

      closeProfileMenu();

      navigate("/auth", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error.message);

      alert("Unable to logout. Please try again.");
    }
  };

  // Profile menu open karna
  const openProfileMenu = (event) => {
    setProfileMenu(event.currentTarget);
  };

  // Profile menu close karna
  const closeProfileMenu = () => {
    setProfileMenu(null);
  };

  // Settings open karna
  const openSettings = () => {
    closeProfileMenu();

    setUpdatedName(userData?.name || "");
    setProfileError("");

    setSettingsOpen(true);
  };

  // Meeting history page par jaana
  const openMeetingHistory = () => {
    closeProfileMenu();
    navigate("/history");
  };

  // Updated account name database mein save karna
  const saveProfile = async () => {
    const name = updatedName.trim();

    setProfileError("");

    if (!name) {
      setProfileError("Please enter your name");
      return;
    }

    setProfileLoading(true);

    try {
      await updateUserProfile(name);

      setSettingsOpen(false);
    } catch (error) {
      setProfileError(
        error.response?.data?.message || "Unable to update profile",
      );
    } finally {
      setProfileLoading(false);
    }
  };

  return (
    <div className="dashboard-page">
      {/* Navbar */}
      <nav className="dashboard-navbar">
        <div className="dashboard-brand">
          <div className="dashboard-logo">
            <Videocam />
          </div>

          <h2>Air Video Call</h2>
        </div>

        <div className="dashboard-user">
          {/* Profile Button */}
          <button
            type="button"
            className="profile-button"
            onClick={openProfileMenu}
            aria-label="Open profile menu"
            aria-haspopup="menu"
            aria-expanded={Boolean(profileMenu)}
          >
            <span className="dashboard-avatar">
              {userName.charAt(0).toUpperCase()}
            </span>

            <span>{userName}</span>

            <KeyboardArrowDown />
          </button>

          {/* Profile Dropdown */}
          <Menu
            anchorEl={profileMenu}
            open={Boolean(profileMenu)}
            onClose={closeProfileMenu}
            anchorOrigin={{
              vertical: "bottom",
              horizontal: "right",
            }}
            transformOrigin={{
              vertical: "top",
              horizontal: "right",
            }}
          >
            {/* User Details */}
            <div className="profile-menu-details">
              <h4>{userName}</h4>
              <p>{userData?.username}</p>
            </div>

            <Divider />

            {/* Settings */}
            <MenuItem onClick={openSettings}>
              <ListItemIcon>
                <Settings fontSize="small" />
              </ListItemIcon>
              Settings
            </MenuItem>

            {/* Meeting History */}
            <MenuItem onClick={openMeetingHistory}>
              <ListItemIcon>
                <History fontSize="small" />
              </ListItemIcon>
              Meeting History
            </MenuItem>

            <Divider />

            {/* Logout */}
            <MenuItem onClick={logoutUser} sx={{ color: "#dc2626" }}>
              <ListItemIcon>
                <Logout fontSize="small" sx={{ color: "#dc2626" }} />
              </ListItemIcon>
              Logout
            </MenuItem>
          </Menu>
        </div>
      </nav>

      <main className="dashboard-main">
        {/* Welcome Section */}
        <section className="dashboard-welcome">
          <div>
            <span className="dashboard-tag">YOUR PERSONAL WORKSPACE</span>

            <h1>Welcome back, {userName}! 👋</h1>

            <p>Connect, collaborate and communicate from anywhere.</p>

            <span className="dashboard-online">
              <span className="online-dot"></span>
              Signed in
            </span>
          </div>

          <img src="/undraw_calling_ieh0.png" alt="Video calling" />
        </section>

        {/* Quick Actions */}
        <h2 className="dashboard-section-title">Quick Actions</h2>

        <section className="dashboard-actions">
          {/* New Meeting */}
          <button
            type="button"
            className="action-card primary-action"
            onClick={handleNewMeeting}
            disabled={loading}
          >
            <VideoCall className="action-icon" />

            <h3>New Meeting</h3>

            <p>Start an instant video call</p>
          </button>

          {/* Join Meeting */}
          <button
            type="button"
            className="action-card"
            onClick={() => meetingInput.current?.focus()}
          >
            <Add className="action-icon" />

            <h3>Join Meeting</h3>

            <p>Connect using a meeting code</p>
          </button>

          {/* Meeting History */}
          <button
            type="button"
            className="action-card"
            onClick={openMeetingHistory}
          >
            <History className="action-icon" />

            <h3>Meeting History</h3>

            <p>Explore your previous calls</p>
          </button>

          {/* Schedule Meeting */}
          <button type="button" className="action-card" disabled>
            <CalendarMonth className="action-icon" />

            <h3>Schedule Meeting</h3>

            <p>Plan your next meeting</p>

            <span className="coming-soon">Coming soon</span>
          </button>
        </section>

        {/* Join Meeting Form */}
        <section className="dashboard-join">
          <h2>Join a meeting</h2>

          <p>Enter the meeting code shared with you.</p>

          <form
            className="dashboard-join-form"
            onSubmit={(e) => {
              e.preventDefault();
              handleJoinVideoCall(meetingCode);
            }}
          >
            <input
              ref={meetingInput}
              type="text"
              value={meetingCode}
              onChange={(e) => {
                setMeetingCode(e.target.value);
                setError("");
              }}
              placeholder="Enter meeting code"
              aria-label="Meeting code"
              disabled={loading}
            />

            <button type="submit" disabled={loading}>
              {loading ? "Please wait..." : "Join Meeting"}
            </button>
          </form>

          {error && <p className="dashboard-error">{error}</p>}
        </section>
      </main>

      {/* Account Settings Dialog */}
      <Dialog
        open={settingsOpen}
        onClose={() => {
          if (!profileLoading) {
            setSettingsOpen(false);
          }
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Account Settings</DialogTitle>

        <DialogContent>
          <div className="account-settings">
            <label htmlFor="profile-name">Full Name</label>

            <input
              id="profile-name"
              type="text"
              value={updatedName}
              onChange={(e) => {
                setUpdatedName(e.target.value);
                setProfileError("");
              }}
              placeholder="Enter your full name"
              maxLength={80}
              disabled={profileLoading}
            />

            <label htmlFor="profile-email">Email Address</label>

            <input
              id="profile-email"
              type="email"
              value={userData?.username || ""}
              readOnly
            />

            {profileError && (
              <p style={{ color: "#dc2626", fontSize: "13px" }}>
                {profileError}
              </p>
            )}
          </div>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setSettingsOpen(false)}
            disabled={profileLoading}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={saveProfile}
            disabled={
              profileLoading ||
              !updatedName.trim() ||
              updatedName.trim() === userName
            }
            sx={{ backgroundColor: "#6366f1" }}
          >
            {profileLoading ? "Saving..." : "Save Changes"}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}

export default withAuth(HomeComponent);

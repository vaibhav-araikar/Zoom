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
      validCode.length > 128 ||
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
    if (profileLoading) return;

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

          <h2>
            Call<span>Sphere</span>
          </h2>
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

            <span className="dashboard-user-name">{userName}</span>

            <KeyboardArrowDown
              className={
                profileMenu
                  ? "profile-arrow profile-arrow-open"
                  : "profile-arrow"
              }
            />
          </button>

          {/* Profile Dropdown */}
          <Menu
            className="dashboard-profile-menu"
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
              <span className="dashboard-avatar">
                {userName.charAt(0).toUpperCase()}
              </span>

              <div className="profile-menu-info">
                <h4>{userName}</h4>
                <p>{userData?.username}</p>
              </div>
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
            <MenuItem onClick={logoutUser} className="dashboard-logout-item">
              <ListItemIcon>
                <Logout fontSize="small" />
              </ListItemIcon>
              Logout
            </MenuItem>
          </Menu>
        </div>
      </nav>

      <main className="dashboard-main">
        {/* Welcome Section */}
        <section className="dashboard-welcome">
          <div className="dashboard-welcome-content">
            <span className="dashboard-tag">YOUR PERSONAL WORKSPACE</span>

            <h1>
              Welcome back, <span>{userName}!</span> 👋
            </h1>

            <p>Connect, collaborate and communicate from anywhere.</p>

            <span className="dashboard-online">
              <span className="online-dot"></span>
              Signed in
            </span>
          </div>

          {/* New CallSphere themed video graphic */}
          <div className="dashboard-welcome-art" aria-hidden="true">
            <div className="dashboard-orbit orbit-one"></div>
            <div className="dashboard-orbit orbit-two"></div>

            <div className="dashboard-art-icon">
              <Videocam />
            </div>

            <div className="dashboard-art-status">
              <span className="online-dot"></span>
              Ready to connect
            </div>
          </div>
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
            aria-busy={loading}
          >
            <div className="action-icon-box">
              {loading ? (
                <span className="dashboard-spinner"></span>
              ) : (
                <VideoCall className="action-icon" />
              )}
            </div>

            <h3>{loading ? "Creating Meeting..." : "New Meeting"}</h3>

            <p>Start an instant video call</p>
          </button>

          {/* Join Meeting */}
          <button
            type="button"
            className="action-card"
            disabled={loading}
            onClick={() => {
              meetingInput.current?.focus({
                preventScroll: true,
              });

              meetingInput.current?.scrollIntoView({
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                  .matches
                  ? "auto"
                  : "smooth",
                block: "center",
              });
            }}
          >
            <div className="action-icon-box">
              <Add className="action-icon" />
            </div>

            <h3>Join Meeting</h3>

            <p>Connect using a meeting code</p>
          </button>

          {/* Meeting History */}
          <button
            type="button"
            className="action-card"
            onClick={openMeetingHistory}
          >
            <div className="action-icon-box">
              <History className="action-icon" />
            </div>

            <h3>Meeting History</h3>

            <p>Explore your previous calls</p>
          </button>

          {/* Schedule Meeting */}
          <button
            type="button"
            className="action-card schedule-action"
            disabled
          >
            <div className="action-icon-box">
              <CalendarMonth className="action-icon" />
            </div>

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
              autoComplete="off"
              maxLength={128}
              disabled={loading}
            />

            <button type="submit" disabled={loading}>
              {loading ? "Please wait..." : "Join Meeting"}
            </button>
          </form>

          {error && (
            <p className="dashboard-error" role="alert">
              {error}
            </p>
          )}
        </section>
      </main>

      {/* Dashboard Footer */}
      <footer className="dashboard-footer">
        <span>
          © {new Date().getFullYear()} CallSphere. All rights reserved.
        </span>

        <p>Stay connected no matter the distance.</p>
      </footer>

      {/* Account Settings Dialog */}
      <Dialog
        className="dashboard-settings-dialog"
        open={settingsOpen}
        onClose={() => {
          if (!profileLoading) {
            setSettingsOpen(false);
          }
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          <div className="settings-title">
            <div className="settings-title-icon">
              <Settings />
            </div>

            <div>
              <h3>Account Settings</h3>

              <p>Manage your personal information</p>
            </div>
          </div>
        </DialogTitle>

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

            <span className="settings-input-hint">
              Your registered email address is read-only.
            </span>

            {profileError && (
              <p className="dashboard-error" role="alert">
                {profileError}
              </p>
            )}
          </div>
        </DialogContent>

        <DialogActions>
          <Button
            className="settings-cancel-button"
            onClick={() => setSettingsOpen(false)}
            disabled={profileLoading}
          >
            Cancel
          </Button>

          <Button
            className="settings-save-button"
            variant="contained"
            onClick={saveProfile}
            disabled={
              profileLoading ||
              !updatedName.trim() ||
              updatedName.trim() === userName
            }
          >
            {profileLoading ? "Saving..." : "Save Changes"}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}

export default withAuth(HomeComponent);

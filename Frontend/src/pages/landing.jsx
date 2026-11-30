import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./landing.css";

import {
  Videocam,
  VideoCall,
  Mic,
  ScreenShare,
  Chat,
  CallEnd,
  Smartphone,
  Link as LinkIcon,
  ArrowForward,
  Groups,
} from "@mui/icons-material";

const features = [
  {
    title: "Face-to-face, instantly",
    text: "Create a meeting and connect with your favorite people. No downloads required.",
    icon: <VideoCall />,
  },
  {
    title: "Join with just a code",
    text: "Guests can enter a meeting code and join without creating an account.",
    icon: <LinkIcon />,
  },
  {
    title: "Any screen you have",
    text: "Connect from your phone, tablet or laptop with a responsive meeting experience.",
    icon: <Smartphone />,
  },
];

const steps = [
  {
    title: "Create a room",
    text: "Log in and start a call in one click.",
  },
  {
    title: "Share the code",
    text: "Send the meeting code to anyone you like.",
  },
  {
    title: "Start talking",
    text: "They join from any compatible device and you're together.",
  },
];

// Demo participants for landing page preview
const participants = [
  {
    name: "Alex",
    initial: "A",
  },
  {
    name: "Sam",
    initial: "S",
  },
  {
    name: "Jordan",
    initial: "J",
  },
  {
    name: "You",
    initial: "Y",
  },
];

export default function Landing() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  const navigate = useNavigate();

  // Change to match your meeting route
  const joinRoom = (e) => {
    e.preventDefault();

    const meetingCode = code.trim();

    setError("");

    // Empty meeting code allow nahi karna
    if (!meetingCode) {
      setError("Please enter a meeting code");
      return;
    }

    // Website ke existing routes ko meeting code nahi banana
    const reservedCodes = [
      "home",
      "auth",
      "login",
      "register",
      "history",
      "forgot-password",
    ];

    // Meeting code validate karna
    if (
      !/^[a-zA-Z0-9_-]+$/.test(meetingCode) ||
      meetingCode.length > 128 ||
      reservedCodes.includes(meetingCode.toLowerCase())
    ) {
      setError("Please enter a valid meeting code");
      return;
    }

    // Meeting lobby open karna
    navigate(`/${meetingCode}`);
  };

  return (
    <div className="lnd">
      {/* Navbar */}
      <header className="lnd-nav">
        <Link to="/" className="lnd-brand">
          <span className="lnd-logo" aria-hidden="true">
            <Videocam />
          </span>

          <span>
            Call<span className="lnd-brand-accent">Sphere</span>
          </span>
        </Link>

        <nav className="lnd-links" aria-label="Main">
          <a href="#why" className="lnd-link lnd-desktop-link">
            Features
          </a>

          <a href="#how" className="lnd-link lnd-desktop-link">
            How it works
          </a>

          <Link to="/auth" className="lnd-link">
            Log in
          </Link>

          <Link to="/register" className="lnd-cta-sm">
            Register
            <ArrowForward />
          </Link>
        </nav>
      </header>

      <main>
        {/* Hero Section */}
        <section className="lnd-hero">
          <div className="lnd-copy">
            <div className="lnd-eyebrow">
              <span className="lnd-dot"></span>
              YOUR WORLD. ONE CONNECTION AWAY.
            </div>

            <h1>
              Stay connected <span>no matter the distance.</span>
            </h1>

            <p className="lnd-sub">
              Bring people together with simple, real-time video calls. From
              everyday conversations to meaningful meetings, make every
              connection count.
            </p>

            {/* Main Actions */}
            <div className="lnd-actions">
              <Link to="/auth" className="lnd-btn">
                Get started
                <ArrowForward />
              </Link>

              <span className="lnd-action-note">
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="m8 12 3 3 5-6" />
                </svg>
                No downloads required
              </span>
            </div>

            {/* Guest Meeting Form */}
            <div className="lnd-guest-section">
              <p className="lnd-guest-label">Have a meeting code?</p>

              <form className="lnd-join" onSubmit={joinRoom}>
                <LinkIcon className="lnd-join-icon" />

                <input
                  type="text"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setError("");
                  }}
                  placeholder="Enter meeting code"
                  aria-label="Meeting code"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "lnd-join-error" : undefined}
                  maxLength={128}
                  autoComplete="off"
                />

                <button type="submit">Join as guest</button>
              </form>

              {error && (
                <p id="lnd-join-error" className="lnd-error" role="alert">
                  {error}
                </p>
              )}

              <p className="lnd-guest-hint">
                No account needed to join an existing meeting.
              </p>
            </div>

            <div className="lnd-trust">
              <span>
                <Videocam />
                Real-time video
              </span>

              <span>
                <Groups />
                Guest access
              </span>

              <span>
                <Smartphone />
                Any device
              </span>
            </div>
          </div>

          {/* Meeting Interface Preview */}
          <div className="lnd-visual" aria-hidden="true">
            <div className="lnd-orb"></div>

            <div className="lnd-orbit lnd-orbit-one"></div>
            <div className="lnd-orbit lnd-orbit-two"></div>

            <div className="lnd-meeting-preview">
              <div className="lnd-preview-header">
                <div className="lnd-preview-brand">
                  <span className="lnd-preview-logo">
                    <Videocam />
                  </span>

                  <div>
                    <h3>CallSphere Meeting</h3>
                    <p>Meeting preview</p>
                  </div>
                </div>

                <span className="lnd-live-status">
                  <span className="lnd-dot"></span>
                  Connected
                </span>
              </div>

              <div className="lnd-video-grid">
                {participants.map((participant, index) => (
                  <div
                    key={participant.name}
                    className={`lnd-video-tile ${
                      index === 3 ? "lnd-own-tile" : ""
                    }`}
                  >
                    {index === 3 && <span className="lnd-host-tag">Host</span>}

                    <div className="lnd-video-avatar">
                      {participant.initial}
                    </div>

                    <div className="lnd-video-details">
                      <span>{participant.name}</span>
                      <Mic />
                    </div>
                  </div>
                ))}
              </div>

              {/* Decorative meeting controls */}
              <div className="lnd-preview-controls">
                <span className="lnd-ctl">
                  <Mic />
                </span>

                <span className="lnd-ctl">
                  <Videocam />
                </span>

                <span className="lnd-ctl">
                  <ScreenShare />
                </span>

                <span className="lnd-ctl">
                  <Chat />
                </span>

                <span className="lnd-ctl lnd-ctl--end">
                  <CallEnd />
                </span>
              </div>
            </div>

            {/* Floating Decorations */}
            <div className="lnd-float lnd-float--a">
              <span className="lnd-floating-icon">
                <Groups />
              </span>

              <div>
                <strong>Connect anywhere</strong>
                <p>Bring everyone together</p>
              </div>
            </div>

            <div className="lnd-float lnd-float--b">
              <span className="lnd-dot"></span>

              <span>Ready to connect</span>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="lnd-section" aria-labelledby="why">
          <div className="lnd-section-heading">
            <span className="lnd-section-label">BUILT FOR CONNECTION</span>

            <h2 id="why">
              Everything you need to <span>feel close.</span>
            </h2>

            <p>Simple features that make connecting with others easier.</p>
          </div>

          <div className="lnd-cards">
            {features.map((feature) => (
              <article key={feature.title} className="lnd-card">
                <span className="lnd-icon">{feature.icon}</span>

                <h3>{feature.title}</h3>

                <p>{feature.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section className="lnd-section" aria-labelledby="how">
          <div className="lnd-section-heading">
            <span className="lnd-section-label">SIMPLE BY DESIGN</span>

            <h2 id="how">
              Your first call in <span>three steps.</span>
            </h2>

            <p>Spend less time setting up and more time connecting.</p>
          </div>

          <ol className="lnd-steps">
            {steps.map((step, index) => (
              <li key={step.title}>
                <span className="lnd-num">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <h3>{step.title}</h3>

                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Create Account Banner */}
        <section className="lnd-banner">
          <span className="lnd-banner-icon">
            <VideoCall />
          </span>

          <span className="lnd-section-label">
            YOUR NEXT CONVERSATION STARTS HERE
          </span>

          <h2>
            Someone is waiting <span>to see you.</span>
          </h2>

          <p>
            Create an account and start your first conversation with CallSphere.
          </p>

          <Link to="/register" className="lnd-btn">
            Create an account
            <ArrowForward />
          </Link>
        </section>
      </main>

      {/* Footer */}
      <footer className="lnd-footer">
        <div className="lnd-footer-brand">
          <Link to="/" className="lnd-brand">
            <span className="lnd-logo">
              <Videocam />
            </span>

            <span>
              Call<span className="lnd-brand-accent">Sphere</span>
            </span>
          </Link>

          <p>Stay connected no matter the distance.</p>
        </div>

        <div className="lnd-footer-links">
          <a href="#why">Features</a>

          <a href="#how">How it works</a>

          <Link to="/auth">Log in</Link>

          <Link to="/register">Register</Link>
        </div>

        <p className="lnd-copyright">
          © {new Date().getFullYear()} CallSphere. All rights reserved.
        </p>
      </footer>
    </div>
  );
}

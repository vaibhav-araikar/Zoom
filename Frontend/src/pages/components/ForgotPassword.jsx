import { useState } from "react";
import { Link } from "react-router-dom";
import OutlinedInput from "@mui/material/OutlinedInput";
import Button from "@mui/material/Button";
import VideocamRoundedIcon from "@mui/icons-material/VideocamRounded";

import "./ForgotPassword.css";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();

    setError("");

    const validEmail = email.trim();

    // Email address validate karna
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(validEmail)) {
      setError("Please enter a valid email address");
      return;
    }

    // Backend password reset API abhi implement nahi hui hai
    setSubmitted(true);
  };

  return (
    <div className="forgot-page">
      {/* Background effects */}
      <div className="forgot-glow forgot-glow-orange"></div>
      <div className="forgot-glow forgot-glow-secondary"></div>

      <div className="forgot-card">
        {/* Brand */}
        <Link to="/" className="forgot-brand">
          <div className="small-camera-logo">
            <VideocamRoundedIcon />
          </div>

          <span>
            Call<strong>Sphere</strong>
          </span>
        </Link>

        {!submitted ? (
          <>
            {/* Heading */}
            <div className="forgot-heading">
              <div className="forgot-lock-icon">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="11" width="18" height="10" rx="3" />

                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />

                  <circle cx="12" cy="15.5" r="1" />

                  <path d="M12 16.5v1.5" />
                </svg>
              </div>

              <div className="welcome-text">ACCOUNT RECOVERY</div>

              <h1>Forgot password?</h1>

              <p>
                Enter your registered email address to recover access to your
                CallSphere account.
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} noValidate>
              <div className="forgot-input-group">
                <label htmlFor="forgot-email">Email address</label>

                <OutlinedInput
                  id="forgot-email"
                  name="email"
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError("");
                  }}
                  autoComplete="email"
                  error={Boolean(error)}
                  inputProps={{
                    "aria-describedby": error ? "forgot-error" : undefined,
                  }}
                  required
                  fullWidth
                  startAdornment={
                    <svg
                      className="forgot-email-icon"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="5" width="18" height="14" rx="3" />

                      <path d="m3 7 9 6 9-6" />
                    </svg>
                  }
                />

                {error && (
                  <p id="forgot-error" className="forgot-error" role="alert">
                    {error}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="contained"
                fullWidth
                className="reset-button"
              >
                <span>Send reset link</span>

                <span className="forgot-button-arrow">→</span>
              </Button>
            </form>

            {/* Back */}
            <Link to="/auth" className="back-login">
              <span>←</span>
              Back to Sign in
            </Link>
          </>
        ) : (
          /* Success message */
          // Backend integration pending, isliye actual email
          // send hone ka confirmation abhi show nahi karna
          <div className="reset-success">
            <div className="success-icon">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="5" width="18" height="14" rx="3" />

                <path d="m3 7 9 6 9-6" />
              </svg>
            </div>

            <div className="welcome-text">ACCOUNT RECOVERY</div>

            <h1>Coming soon</h1>

            <p>
              Password recovery is currently unavailable. No reset email has
              been sent.
            </p>

            <div className="forgot-email-preview">
              <span>Entered email address</span>
              <strong>{email.trim()}</strong>
            </div>

            <Link to="/auth" className="back-login-button">
              Back to Sign in
              <span className="forgot-button-arrow">→</span>
            </Link>

            <button
              type="button"
              className="forgot-resend-button"
              onClick={() => {
                setSubmitted(false);
                setError("");
              }}
            >
              Use a different email address
            </button>
          </div>
        )}

        {/* Security information */}
        <div className="forgot-security">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" />

            <path d="m9 12 2 2 4-4" />
          </svg>

          <span>Your account security matters.</span>
        </div>
      </div>

      {/* Footer */}
      <footer className="forgot-footer">
        <p>Stay connected no matter the distance.</p>

        <span>
          © {new Date().getFullYear()} CallSphere. All rights reserved.
        </span>
      </footer>
    </div>
  );
}

export default ForgotPassword;

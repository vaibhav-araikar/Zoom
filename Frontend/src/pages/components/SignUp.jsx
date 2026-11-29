import { useContext, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";

import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";

import { AuthContext } from "../../contexts/AuthContext";

export default function SignUp() {
  const { handleRegister } = useContext(AuthContext);

  const { busy, setBusy, leaving } = useOutletContext();

  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [nameError, setNameError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [receiveUpdates, setReceiveUpdates] = useState(false);

  const [registrationError, setRegistrationError] = useState("");

  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading || busy || leaving) return;

    setNameError("");
    setEmailError("");
    setPasswordError("");
    setRegistrationError("");

    let isValid = true;

    // Name validation
    if (!name.trim()) {
      setNameError("Name is required.");
      isValid = false;
    }

    // Email validation
    if (!email.trim()) {
      setEmailError("Email is required.");
      isValid = false;
    } else if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setEmailError("Please enter a valid email address.");

      isValid = false;
    }

    // Password validation
    if (!password) {
      setPasswordError("Password is required.");
      isValid = false;
    } else if (password.length < 6) {
      setPasswordError("Password must be at least 6 characters.");

      isValid = false;
    }

    if (!isValid) {
      return;
    }

    setLoading(true);
    setBusy(true);

    try {
      console.log("Sending registration request...");

      const result = await handleRegister(name.trim(), email.trim(), password);

      console.log("Registration successful:", result);

      setName("");
      setEmail("");
      setPassword("");

      // Smooth redirect to sign in after registration
      navigate("/auth", {
        replace: true,

        state: {
          registered: true,
        },
      });
    } catch (error) {
      console.error("Registration failed:", error);

      const message =
        error.response?.data?.message ||
        error.message ||
        "Registration failed. Please try again.";

      setRegistrationError(message);
    } finally {
      setLoading(false);
      setBusy(false);
    }
  };

  return (
    // Form
    <form className="cs-auth-form" onSubmit={handleSubmit} noValidate>
      {/* Name */}
      <div className="cs-input-group">
        <label htmlFor="name">Full name</label>

        <div
          className={`cs-input-wrapper ${nameError ? "cs-input-error" : ""}`}
        >
          <input
            id="name"
            name="name"
            type="text"
            placeholder="Enter your full name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setNameError("");
            }}
            autoComplete="name"
            disabled={loading || leaving}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? "name-error" : undefined}
            required
          />
        </div>

        {nameError && (
          <span id="name-error" className="cs-field-error">
            {nameError}
          </span>
        )}
      </div>

      {/* Email */}
      <div className="cs-input-group">
        <label htmlFor="email">Email address</label>

        <div
          className={`cs-input-wrapper ${emailError ? "cs-input-error" : ""}`}
        >
          <input
            id="email"
            name="email"
            type="email"
            placeholder="your@email.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setEmailError("");
              setRegistrationError("");
            }}
            autoComplete="email"
            disabled={loading || leaving}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "email-error" : undefined}
            required
          />
        </div>

        {emailError && (
          <span id="email-error" className="cs-field-error">
            {emailError}
          </span>
        )}
      </div>

      {/* Password */}
      <div className="cs-input-group">
        <label htmlFor="password">Password</label>

        <div
          className={`cs-input-wrapper ${
            passwordError ? "cs-input-error" : ""
          }`}
        >
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            placeholder="At least 6 characters"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setPasswordError("");
            }}
            autoComplete="new-password"
            disabled={loading || leaving}
            aria-invalid={Boolean(passwordError)}
            aria-describedby={passwordError ? "password-error" : undefined}
            required
          />

          <button
            type="button"
            className="cs-password-toggle"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            disabled={loading || leaving}
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
          </button>
        </div>

        {passwordError && (
          <span id="password-error" className="cs-field-error">
            {passwordError}
          </span>
        )}
      </div>

      {/* Checkbox */}
      <label className="cs-checkbox">
        <input
          type="checkbox"
          checked={receiveUpdates}
          onChange={(e) => setReceiveUpdates(e.target.checked)}
          disabled={loading || leaving}
        />

        <span>I want to receive updates via email.</span>
      </label>

      {/* Error message */}
      {registrationError && (
        <p className="cs-auth-error" role="alert">
          {registrationError}
        </p>
      )}

      {/* Signup button */}
      <button
        type="submit"
        className="cs-primary-button"
        disabled={loading || busy || leaving}
      >
        {loading ? (
          <>
            <span className="cs-spinner"></span>

            <span>Creating account...</span>
          </>
        ) : (
          <>
            <span>Create account</span>

            <span className="cs-button-arrow">→</span>
          </>
        )}
      </button>
    </form>
  );
}

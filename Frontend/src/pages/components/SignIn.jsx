import { useState, useContext } from "react";
import { Link, useLocation, useOutletContext } from "react-router-dom";

import { AuthContext } from "../../contexts/AuthContext";

import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";

export default function SignInCard() {
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const [password, setPassword] = useState("");
  const [userName, setUserName] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { handleLogin } = useContext(AuthContext);

  const { busy, setBusy, leaving, finishLogin } = useOutletContext();

  const location = useLocation();

  // Login form submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading || busy || leaving) return;

    setError("");
    setLoading(true);
    setBusy(true);

    try {
      const response = await handleLogin(userName.trim(), password);

      if (!response?.token) {
        throw new Error("Login token not received");
      }

      console.log("Login successful");

      console.log("Token stored:", !!localStorage.getItem("token"));

      // Smooth dashboard transition
      finishLogin();
    } catch (error) {
      setError(
        error.response?.data?.message ||
          error.message ||
          "Login failed. Please try again.",
      );
    } finally {
      setLoading(false);
      setBusy(false);
    }
  };

  return (
    <form className="cs-auth-form" onSubmit={handleSubmit}>
      {/* Registration success message */}
      {location.state?.registered && !error && (
        <p className="cs-auth-success" role="status">
          Account created successfully. You can now sign in.
        </p>
      )}

      {/* Email */}
      <div className="cs-input-group">
        <label htmlFor="email">Email address</label>

        <div className="cs-input-wrapper">
          <input
            id="email"
            type="email"
            placeholder="your@email.com"
            value={userName}
            onChange={(e) => {
              setUserName(e.target.value);
              setError("");
            }}
            autoComplete="username"
            required
            disabled={loading || leaving}
          />
        </div>
      </div>

      {/* Password */}
      <div className="cs-input-group">
        <label htmlFor="password">Password</label>

        <div className="cs-input-wrapper">
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder="Enter your password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError("");
            }}
            autoComplete="current-password"
            required
            disabled={loading || leaving}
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
      </div>

      {/* Error message */}
      {error && (
        <p className="cs-auth-error" role="alert">
          {error}
        </p>
      )}

      {/* Remember / Forgot */}
      <div className="cs-options-row">
        <label className="cs-checkbox">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            disabled={loading || leaving}
          />

          <span>Remember me</span>
        </label>

        <Link
          to="/forgot-password"
          className="cs-forgot-link"
          onClick={(event) => {
            if (loading || leaving) {
              event.preventDefault();
            }
          }}
        >
          Forgot password?
        </Link>
      </div>

      {/* Sign in */}
      <button
        type="submit"
        className="cs-primary-button"
        disabled={loading || busy || leaving}
      >
        {loading || leaving ? (
          <>
            <span className="cs-spinner"></span>

            <span>{leaving ? "Welcome to CallSphere!" : "Signing in..."}</span>
          </>
        ) : (
          <>
            <span>Sign in</span>

            <span className="cs-button-arrow">→</span>
          </>
        )}
      </button>
    </form>
  );
}

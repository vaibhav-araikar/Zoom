import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";

import VideocamRoundedIcon from "@mui/icons-material/VideocamRounded";

import "./AuthLayout.css";

export default function AuthLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  const isRegister = location.pathname === "/register";

  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const timerRef = useRef(null);

  // Smooth page transition
  useEffect(() => {
    setLeaving(false);

    return () => {
      window.clearTimeout(timerRef.current);
    };
  }, [location.pathname]);

  // Smooth dashboard transition after successful login
  const finishLogin = () => {
    setLeaving(true);

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    timerRef.current = window.setTimeout(
      () => {
        navigate("/home", { replace: true });
      },
      reducedMotion ? 0 : 280,
    );
  };

  const nextPath = isRegister ? "/auth" : "/register";

  return (
    <main className="cs-auth-page">
      {/* Background decorative elements */}
      <div className="cs-page-glow cs-page-glow-orange"></div>
      <div className="cs-page-glow cs-page-glow-purple"></div>

      <div
        className={`cs-auth-shell ${
          isRegister ? "cs-register-mode" : "cs-login-mode"
        } ${leaving ? "cs-auth-leaving" : ""}`}
      >
        {/* Artwork section */}
        <section className="cs-auth-art">
          <div className="cs-art-glow"></div>

          <div className="cs-art-ribbon cs-ribbon-one"></div>
          <div className="cs-art-ribbon cs-ribbon-two"></div>
          <div className="cs-art-ribbon cs-ribbon-three"></div>

          <div className="cs-art-dots"></div>

          {/* Brand */}
          <Link
            to="/"
            className="cs-auth-brand"
            onClick={(event) => {
              if (busy || leaving) {
                event.preventDefault();
              }
            }}
          >
            <div className="cs-brand-logo">
              <VideocamRoundedIcon />
            </div>

            <span>
              Call<strong>Sphere</strong>
            </span>
          </Link>

          {/* Brand description */}
          <div className="cs-art-content">
            <span className="cs-art-caption">VIDEO CALLING, REIMAGINED</span>

            {/* Original tagline */}
            <h1>
              Stay connected
              <span>no matter the distance.</span>
            </h1>

            <p>
              Bring your favorite people together. From everyday conversations
              to meaningful meetings, make every connection count.
            </p>

            {/* Product features */}
            <div className="cs-art-features">
              <span>
                <i></i>
                Real-time video calls
              </span>

              <span>
                <i></i>
                Instant meetings
              </span>

              <span>
                <i></i>
                Seamless collaboration
              </span>
            </div>
          </div>

          <div className="cs-art-footer">
            <span className="cs-online-dot"></span>

            <span>Your world. One connection away.</span>
          </div>
        </section>

        {/* Authentication section */}
        <section className="cs-auth-form-section">
          <div
            key={isRegister ? "register" : "login"}
            className="cs-auth-form-content"
          >
            {/* Heading */}
            <div className="cs-auth-heading">
              <span className="cs-auth-eyebrow">
                {isRegister ? "YOUR JOURNEY STARTS HERE" : "WELCOME BACK"}
              </span>

              <h2>{isRegister ? "Create account" : "Sign in"}</h2>

              <p>
                {isRegister
                  ? "Join CallSphere and discover a simpler way to connect."
                  : "Your next conversation is just a sign-in away."}
              </p>
            </div>

            {/* Login or registration form */}
            <Outlet
              context={{
                busy,
                setBusy,
                leaving,
                finishLogin,
              }}
            />

            {/* Divider */}
            <div className="cs-auth-divider">
              <span></span>
              <p>or continue with</p>
              <span></span>
            </div>

            {/* Social buttons */}
            <div className="cs-social-grid">
              <button
                type="button"
                className="cs-social-button"
                disabled
                title="Google authentication coming soon"
              >
                <span className="cs-google-icon">G</span>
                Google
              </button>

              <button
                type="button"
                className="cs-social-button"
                disabled
                title="Facebook authentication coming soon"
              >
                <span className="cs-facebook-icon">f</span>
                Facebook
              </button>
            </div>

            {/* Switch between login and register */}
            <div className="cs-auth-switch">
              <p>
                {isRegister ? "Already have an account?" : "New to CallSphere?"}
              </p>

              <Link
                to={nextPath}
                className="cs-switch-button"
                aria-disabled={busy || leaving}
                onClick={(event) => {
                  if (busy || leaving) {
                    event.preventDefault();
                  }
                }}
              >
                <span>
                  {isRegister ? "Sign in to your account" : "Create an account"}
                </span>

                <span className="cs-button-arrow">
                  {isRegister ? "←" : "→"}
                </span>
              </Link>
            </div>
          </div>
        </section>
      </div>

      <footer className="cs-auth-footer">
        © {new Date().getFullYear()} CallSphere. All rights reserved.
      </footer>
    </main>
  );
}

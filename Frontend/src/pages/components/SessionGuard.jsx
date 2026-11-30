import { useContext, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../../contexts/AuthContext";

// Activity aur session checking intervals
const ACTIVITY_INTERVAL = 5000;
const SESSION_CHECK_INTERVAL = 10000;

export default function SessionGuard() {
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);

  const {
    isAuthenticated,
    isChecking,
    setUserData,
    checkSession,
    recordActivity,
  } = useContext(AuthContext);

  // Route change hone par session monitoring restart nahi karna
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  useEffect(() => {
    // Sirf logged in users ki session monitor karna
    if (!isAuthenticated || isChecking) return;

    const token = localStorage.getItem("token");

    if (!token) return;

    let stopped = false;
    let requestPending = false;
    let activityPending = false;

    let lastActivitySent = 0;
    let lastActivityAt = 0;
    let activityTimer = null;

    // Avoid unnecessary API requests

    // Current login session verify karna
    const isCurrentSession = () => {
      return !stopped && localStorage.getItem("token") === token;
    };

    // =====================================
    // AUTOMATIC SESSION EXPIRATION
    // =====================================

    // Automatically clear expired login session
    const expireSession = () => {
      if (!isCurrentSession()) return;

      stopped = true;

      clearTimeout(activityTimer);

      // Browser se expired token remove karna
      localStorage.removeItem("token");

      // Authentication state clear karna
      setUserData(null);

      // Login page par redirect karna
      navigateRef.current("/auth", {
        replace: true,
        state: {
          sessionExpired: true,
        },
      });
    };

    // Handle expired token response
    const handleError = (error) => {
      if (!isCurrentSession()) return;

      if (error.response?.status === 401) {
        expireSession();
      }
    };

    // =====================================
    // VERIFY SESSION
    // =====================================

    // Verify session without extending timeout
    const verifySession = async () => {
      if (!isCurrentSession() || requestPending) {
        return;
      }

      requestPending = true;

      try {
        await checkSession(token);
      } catch (error) {
        handleError(error);
      } finally {
        requestPending = false;
      }
    };

    // =====================================
    // UPDATE USER ACTIVITY
    // =====================================

    // Notify backend about actual user activity
    const sendActivity = async () => {
      activityTimer = null;

      if (!isCurrentSession() || activityPending) {
        return;
      }

      // Hidden tab se unnecessary session renewal nahi karna
      if (document.visibilityState !== "visible") {
        return;
      }

      // Purani activity ki wajah se session renew nahi karna
      if (Date.now() - lastActivityAt > ACTIVITY_INTERVAL * 2) {
        return;
      }

      activityPending = true;
      lastActivitySent = Date.now();

      try {
        await recordActivity(token);
      } catch (error) {
        handleError(error);
      } finally {
        activityPending = false;
      }
    };

    // =====================================
    // USER ACTIVITY MONITORING
    // =====================================

    // Mouse, keyboard, scrolling and touch activity
    const handleActivity = (event) => {
      if (
        !isCurrentSession() ||
        document.visibilityState !== "visible" ||
        !event.isTrusted
      ) {
        return;
      }

      lastActivityAt = Date.now();

      if (activityTimer !== null) return;

      const elapsed = Date.now() - lastActivitySent;

      // Har activity par API call nahi karna
      if (elapsed >= ACTIVITY_INTERVAL) {
        void sendActivity();
      } else {
        activityTimer = window.setTimeout(
          sendActivity,
          ACTIVITY_INTERVAL - elapsed,
        );
      }
    };

    // =====================================
    // TAB VISIBILITY
    // =====================================

    // Check session after returning to the website
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        // Session check karna, expiry extend nahi karna
        void verifySession();
      } else {
        // Pending activity timer clear karna
        clearTimeout(activityTimer);
        activityTimer = null;
      }
    };

    // =====================================
    // MULTIPLE TAB SYNCHRONIZATION
    // =====================================

    // Synchronize logout between browser tabs
    const handleStorage = (event) => {
      if (event.key !== "token") return;

      if (event.newValue === token) return;

      stopped = true;

      clearTimeout(activityTimer);

      // Dusre tab mein logout hua hai
      if (!event.newValue) {
        setUserData(null);

        navigateRef.current("/auth", {
          replace: true,
        });
      } else {
        // Dusre tab mein new account login hua hai
        window.location.reload();
      }
    };

    // =====================================
    // ACTIVITY EVENT LISTENERS
    // =====================================

    const events = [
      "pointermove",
      "pointerdown",
      "keydown",
      "scroll",
      "touchstart",
      "wheel",
    ];

    events.forEach((event) => {
      window.addEventListener(event, handleActivity, {
        passive: true,
        capture: true,
      });
    });

    window.addEventListener("storage", handleStorage);

    // Internet reconnect hone par session verify karna
    window.addEventListener("online", verifySession);

    document.addEventListener("visibilitychange", handleVisibility);

    // Verify immediately without resetting timeout
    void verifySession();

    // Check token validity every 10 seconds
    const sessionInterval = window.setInterval(
      verifySession,
      SESSION_CHECK_INTERVAL,
    );

    // =====================================
    // CLEANUP
    // =====================================

    // Cleanup all listeners and timers
    return () => {
      stopped = true;

      clearInterval(sessionInterval);
      clearTimeout(activityTimer);

      events.forEach((event) => {
        window.removeEventListener(event, handleActivity, true);
      });

      window.removeEventListener("storage", handleStorage);

      window.removeEventListener("online", verifySession);

      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isAuthenticated, isChecking, setUserData, checkSession, recordActivity]);

  return null;
}

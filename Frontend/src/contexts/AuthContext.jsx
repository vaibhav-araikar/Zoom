import { createContext, useState, useEffect, useCallback } from "react";

import axios from "axios";
import server from "../environment";

export const AuthContext = createContext(null);

const clientUrl = axios.create({
  baseURL: `${server.replace(/\/+$/, "")}/api/v1/users`,
});

// Backend se logged in user ki details fetch karna
const getCurrentUser = async (token) => {
  const response = await clientUrl.get("/me", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  return response.data.user;
};

export const AuthProvider = ({ children }) => {
  const [userData, setUserData] = useState(null);
  const [isChecking, setIsChecking] = useState(true);
  const [authError, setAuthError] = useState("");

  // User logged in hai ya nahi
  const isAuthenticated = userData !== null;

  // =====================================
  // RESTORE LOGIN SESSION
  // =====================================

  // Page refresh hone par user ka login restore karna
  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        setIsChecking(false);
        return;
      }

      try {
        const user = await getCurrentUser(token);

        if (!cancelled && localStorage.getItem("token") === token) {
          setUserData(user);
          setAuthError("");
        }
      } catch (error) {
        if (cancelled || localStorage.getItem("token") !== token) {
          return;
        }

        // Invalid token hone par hi token remove karna
        if (error.response?.status === 401) {
          localStorage.removeItem("token");

          setUserData(null);
          setAuthError("");
        } else {
          setAuthError("Unable to verify login. Please refresh.");
        }
      } finally {
        if (!cancelled) {
          setIsChecking(false);
        }
      }
    };

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  // =====================================
  // REGISTER
  // =====================================

  const handleRegister = async (name, email, password) => {
    try {
      const response = await clientUrl.post("/register", {
        name,
        username: email,
        password,
      });

      return response.data.message;
    } catch (error) {
      console.error(
        "Registration API error:",
        error.response?.data || error.message,
      );

      throw error;
    }
  };

  // =====================================
  // LOGIN
  // =====================================

  const handleLogin = async (email, password) => {
    try {
      const response = await clientUrl.post("/login", {
        username: email,
        password,
      });

      const token = response.data.token;

      if (!token) {
        throw new Error("Login token not received");
      }

      // Backend se user ki details fetch karna
      const user = await getCurrentUser(token);

      // Token ko localStorage mein save karna
      localStorage.setItem("token", token);

      // User ki details context mein save karna
      setUserData(user);
      setAuthError("");

      return response.data;
    } catch (error) {
      console.error("Login API error:", error.response?.data || error.message);

      throw error;
    }
  };

  // =====================================
  // LOGOUT
  // =====================================

  // User ko logout karna
  const handleLogout = async () => {
    const token = localStorage.getItem("token");

    try {
      // Backend se token remove karna
      if (token) {
        await clientUrl.post(
          "/logout",
          {},
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );
      }
    } catch (error) {
      // Token already expire ho gaya hai toh local logout allow karna
      if (error.response?.status !== 401) {
        console.error(
          "Logout API error:",
          error.response?.data || error.message,
        );

        throw error;
      }
    }

    // Kisi naye login session ko accidentally remove nahi karna
    if (localStorage.getItem("token") !== token) {
      return;
    }

    // Browser se token remove karna
    localStorage.removeItem("token");

    // Authentication state clear karna
    setUserData(null);
    setAuthError("");
  };

  // =====================================
  // SESSION MANAGEMENT
  // =====================================

  // Check session without extending expiry
  const checkSession = useCallback(async (token) => {
    try {
      if (!token) {
        throw new Error("Login token not found");
      }

      const response = await clientUrl.get("/session", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      return response;
    } catch (error) {
      // Expired session ka error SessionGuard handle karega
      throw error;
    }
  }, []);

  // Update session on genuine user activity
  const recordActivity = useCallback(async (token) => {
    try {
      if (!token) {
        throw new Error("Login token not found");
      }

      const response = await clientUrl.post(
        "/activity",
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      return response;
    } catch (error) {
      // Expired token ko dobara activate nahi karna
      throw error;
    }
  }, []);

  // =====================================
  // UPDATE USER PROFILE
  // =====================================

  // User ka account name update karna
  const updateUserProfile = async (name) => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please login again");
      }

      const response = await clientUrl.patch(
        "/profile",
        { name },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      // Updated user details context mein save karna
      if (localStorage.getItem("token") === token) {
        setUserData(response.data.user);
      }

      return response.data;
    } catch (error) {
      console.error(
        "Update Profile API error:",
        error.response?.data || error.message,
      );

      throw error;
    }
  };

  // =====================================
  // CREATE NEW MEETING
  // =====================================

  // Backend par new meeting create karna
  const createMeeting = async () => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please login again");
      }

      const response = await clientUrl.post(
        "/create_meeting",
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      return response.data.meetingCode;
    } catch (error) {
      console.error(
        "Create Meeting API error:",
        error.response?.data || error.message,
      );

      throw error;
    }
  };

  // =====================================
  // GET MEETING HISTORY
  // =====================================

  const getUserHistory = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please login again");
      }

      // Backend se user ki meeting history fetch karna
      const request = await clientUrl.get("/history", {
        params: {
          token,
        },
      });

      return request.data;
    } catch (error) {
      console.error(
        "Get User History API error:",
        error.response?.data || error.message,
      );

      throw error;
    }
  }, []);

  // =====================================
  // ADD MEETING TO HISTORY
  // =====================================

  const addToUserHistory = async (meetingCode) => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please login again");
      }

      const request = await clientUrl.post("/add_to_history", {
        token,
        meeting_code: meetingCode,
      });

      return request.data;
    } catch (error) {
      console.error(
        "Add to User History API error:",
        error.response?.data || error.message,
      );

      throw error;
    }
  };

  // =====================================
  // AUTH CONTEXT DATA
  // =====================================

  const data = {
    userData,
    setUserData,
    isAuthenticated,
    isChecking,
    authError,

    handleRegister,
    handleLogin,
    handleLogout,

    getUserHistory,
    addToUserHistory,

    updateUserProfile,
    createMeeting,

    // Session management functions
    checkSession,
    recordActivity,
  };

  return <AuthContext.Provider value={data}>{children}</AuthContext.Provider>;
};

// AuthContext.jsx is a React Context file that stores your application's authentication-related data and functions in one place.

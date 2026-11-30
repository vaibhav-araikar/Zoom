import { useContext } from "react";

import {
  BrowserRouter as Router,
  Route,
  Routes,
  Navigate,
  Outlet,
} from "react-router-dom";

import "./App.css";
import "./styles/theme.css";

import SessionGuard from "./pages/components/SessionGuard";
import LandingPage from "./pages/landing";
import ForgotPassword from "./pages/components/ForgotPassword";
import SignUp from "./pages/components/SignUp";
import SignInCard from "./pages/components/SignIn";
import AuthLayout from "./pages/components/AuthLayout";

import { AuthProvider, AuthContext } from "./contexts/AuthContext";

import VideoMeetComponent from "./pages/VideoMeet";
import HomeComponent from "./pages/home";
import History from "./pages/history";

import { ThemeProvider } from "@mui/material/styles";
import muiTheme from "./styles/muiTheme";

// =====================================
// PROTECTED ROUTES
// =====================================

// Sirf logged in users protected pages access kar sakte hai
function ProtectedRoute() {
  const { isAuthenticated, isChecking, authError } = useContext(AuthContext);

  // Page refresh hone par authentication check complete hone dena
  if (isChecking) {
    return (
      <div className="session-loading-page">
        <div className="session-loading-spinner"></div>

        <h2>CallSphere</h2>

        <p>Verifying your session...</p>
      </div>
    );
  }

  // Backend connection error hone par message show karna
  if (authError) {
    return (
      <div className="session-loading-page">
        <h2>Unable to verify session</h2>

        <p>{authError}</p>

        <button
          className="session-retry-button"
          onClick={() => window.location.reload()}
        >
          Try Again
        </button>
      </div>
    );
  }

  // User logged in nahi hai toh login page par bhejna
  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }

  // Valid logged in user ko protected page access dena
  return <Outlet />;
}

// =====================================
// MAIN APPLICATION
// =====================================

function App() {
  return (
    <ThemeProvider theme={muiTheme}>
      <Router>
        <AuthProvider>
          {/* Automatic session expiration */}
          <SessionGuard />

          <Routes>
            <Route path="/" element={<LandingPage />} />

            {/* Authentication Routes */}
            <Route element={<AuthLayout />}>
              <Route path="/auth" element={<SignInCard />} />
              <Route path="/login" element={<SignInCard />} />
              <Route path="/register" element={<SignUp />} />
            </Route>

            {/* Forgot Password */}
            <Route path="/forgot-password" element={<ForgotPassword />} />

            {/* Protected Routes */}
            <Route element={<ProtectedRoute />}>
              {/* Home Page */}
              <Route path="/home" element={<HomeComponent />} />

              {/* Meeting History */}
              <Route path="/history" element={<History />} />
            </Route>

            {/* Public meeting route - Guest aur Registered users dono join kar sakte hai */}
            <Route path="/:url" element={<VideoMeetComponent />} />
            {/* when we will go to http://localhost:5173/abc the video component page will get opened */}
          </Routes>
        </AuthProvider>
      </Router>
    </ThemeProvider>
  );
}

export default App;

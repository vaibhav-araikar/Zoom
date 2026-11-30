import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import "./App.css";
import "./styles/theme.css";

import LandingPage from "./pages/landing";
import ForgotPassword from "./pages/components/ForgotPassword";
import SignUp from "./pages/components/SignUp";
import SignInCard from "./pages/components/SignIn";
import AuthLayout from "./pages/components/AuthLayout";

import { AuthProvider } from "./contexts/AuthContext";

import VideoMeetComponent from "./pages/VideoMeet";
import HomeComponent from "./pages/home";
import History from "./pages/history";

function App() {
  return (
    <Router>
      <AuthProvider>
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

          {/* Home Page */}
          <Route path="/home" element={<HomeComponent />} />

          {/* Meeting History */}
          <Route path="/history" element={<History />} />

          <Route path="/:url" element={<VideoMeetComponent />} />
          {/* when we will go to http://localhost:5173/abc the video component page will get opened */}
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;

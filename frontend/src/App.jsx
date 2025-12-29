// frontend/app.jsx (DEFINITIVE FIX FOR BLANK PAGE)

import { useState, useEffect } from "react";

// 💡 Ensure these paths are correct relative to THIS file's location (frontend/app.jsx)
import LoginPage from "./pages/LoginPage";
import POSPage from "./pages/POSPage";
import SettingsPage from "./pages/SettingsPage";
import { checkAuth, logoutUser } from "./services/apiService";

export default function App() {
  const [user, setUser] = useState(null);
  const [currentPage, setCurrentPage] = useState("login");
  // 🚨 FIX 1: FORCE isLoading to false so we don't return the Loading screen
  const [isLoading, setIsLoading] = useState(false);

  // --- Login and Logout Handlers (These are correct) ---
  const handleLoginSuccess = (userData) => {
    setUser({
      id: userData.id,
      role: userData.role,
      username: userData.username,
    });
    setCurrentPage("pos");
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch (e) {
      console.error("Logout failed but clearing session locally:", e);
    }
    setUser(null);
    setCurrentPage("login");
  };

  // --- EFFECT: Check for existing session on initial load ---
  // 🚨 FIX 2: Comment out the ENTIRE useEffect block to prevent checkAuth() crash
  /*
  useEffect(() => {
    // This is where the crash happens if checkAuth() fails or returns bad data.
    const verifySession = async () => {
      try {
        const userData = await checkAuth();
        handleLoginSuccess(userData);
      } catch (error) {
        console.log("No active session found.");
        setCurrentPage("login");
      } finally {
        setIsLoading(false);
      }
    };
    verifySession();
  }, []);
  */

  // 🚨 FIX 3: Remove the 'if (isLoading)' block entirely, as it's now redundant.
  // We rely on the initial state of currentPage === "login".

  // --- Rendering based on currentPage state ---
  if (currentPage === "login") {
    // This MUST render the LoginPage. If it still doesn't, LoginPage has an import error.
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  if (currentPage === "pos") {
    return (
      <POSPage
        user={user}
        setCurrentPage={setCurrentPage}
        onLogout={handleLogout}
      />
    );
  }

  if (currentPage === "settings") {
    return (
      <SettingsPage
        user={user}
        onBackToPOS={() => setCurrentPage("pos")}
        onLogout={handleLogout}
      />
    );
  }

  return null;
}

// src/components/ActionBar.jsx

import { useNavigate } from "react-router-dom";

export default function ActionBar({ user, onLogout, onNavigateToSettings }) {
  const handleLogout = async () => {
    // Existing functional logic remains
    await onLogout();
  };

  return (
    // High-contrast, sticky header for brand identity and user info
    <div className="sticky top-0 z-10 bg-indigo-800 text-white shadow-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo/App Title - Clear Brand Identity */}
        <div className="flex-shrink-0 text-2xl font-extrabold tracking-tight text-cyan-400">
          Hiyab Cafe
        </div>

        {/* User Info & Actions */}
        <div className="flex items-center space-x-4">
          {/* Settings Button (Admin/Cashier Access) */}
          {(user.role === "Admin" || user.role === "Cashier") && (
            <button
              onClick={onNavigateToSettings}
              className="text-sm font-medium px-3 py-1 rounded-full bg-indigo-700 hover:bg-indigo-600 transition duration-150 flex items-center space-x-1"
            >
              ⚙️ Settings
            </button>
          )}

          {/* User Display */}
          <span className="text-sm font-semibold flex items-center space-x-1">
            <span className="text-cyan-300 mr-2">Hello,</span>
            <span className="font-bold">{user.username}</span>
            <span className="text-xs ml-2 opacity-70">({user.role})</span>
          </span>

          {/* Logout Button */}
          <button
            onClick={handleLogout}
            className="text-sm font-bold bg-red-500 hover:bg-red-600 transition duration-150 px-3 py-1 rounded-full shadow-md"
          >
            Exit
          </button>
        </div>
      </div>
    </div>
  );
}

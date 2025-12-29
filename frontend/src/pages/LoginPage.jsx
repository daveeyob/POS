// src/pages/LoginPage.jsx (Refined)

import { useState } from "react";
import { loginUser } from "../services/apiService"; // Assuming this service exists

export default function LoginPage({ onLoginSuccess }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const user = await loginUser(username, password);
      onLoginSuccess(user);
    } catch (e) {
      setError("Invalid username or password. Please try again.");
      console.error("Login Error:", e);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    // Centered layout with clean, light background
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      {/* Login Card - High Contrast and Shadow */}
      <div className="w-full max-w-md bg-white p-8 rounded-xl shadow-2xl border border-gray-200">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-black text-indigo-800 tracking-tight">
            Hiyab Cafe
          </h1>
          <p className="text-gray-500 text-lg mt-1">Cashier & Admin Access</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Username Field */}
          <div>
            <label
              htmlFor="username"
              className="block text-sm font-semibold text-indigo-700 mb-1"
            >
              Username
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full border-gray-300 p-3 rounded-lg shadow-sm focus:ring-cyan-500 focus:border-cyan-500 transition duration-150"
              placeholder="Enter your username"
            />
          </div>

          {/* Password Field */}
          <div>
            <label
              htmlFor="password"
              className="block text-sm font-semibold text-indigo-700 mb-1"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full border-gray-300 p-3 rounded-lg shadow-sm focus:ring-cyan-500 focus:border-cyan-500 transition duration-150"
              placeholder="Enter your password"
            />
          </div>

          {/* Error Message */}
          {error && (
            <div
              className="p-3 text-sm text-red-700 bg-red-100 rounded-lg font-medium"
              role="alert"
            >
              {error}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading}
            className={`w-full py-3 font-bold text-lg rounded-xl transition duration-300 transform ${
              isLoading
                ? "bg-indigo-400 cursor-not-allowed"
                : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg hover:shadow-xl"
            }`}
          >
            {isLoading ? "Logging In..." : "Log In"}
          </button>
        </form>
      </div>
    </div>
  );
}

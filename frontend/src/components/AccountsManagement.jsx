import { useState, useEffect } from "react";
import Dialog from "../components/Dialog";
import {
  getUsers,
  createUser,
  updateUser,
  deleteUser,
} from "../services/apiService";

// This component now handles two views:
// 1. User Management (CRUD for all users - Admin only)
// 2. My Account (personal password/name update - for all users)
export default function AccountsManagement({ userRole, activeView }) {
  // Determine if the component should display the multi-user management interface
  const isUserManagement = activeView === "User Management";

  // --- State Initialization (Used for User Management View) ---
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null); // Form State

  const initialFormState = {
    id: null,
    username: "",
    password: "",
    name: "",
    role: "Waiter",
  };
  const [formData, setFormData] = useState(initialFormState);
  const [isEditing, setIsEditing] = useState(false); // Dialog State (using the new component)

  const [dialog, setDialog] = useState({
    show: false,
    title: "",
    message: "",
    onConfirm: null,
    onCancel: null,
  }); // --- Utility Functions ---

  useEffect(() => {
    // Only run fetchUsers if the current view is User Management
    if (isUserManagement) {
      fetchUsers();
    }
  }, [isUserManagement]);

  const fetchUsers = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getUsers();
      setUsers(data);
    } catch (e) {
      setError("Failed to fetch user list.");
      console.error("Fetch Users Error:", e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleEdit = (user) => {
    setFormData({
      id: user.id,
      username: user.username, // NOTE: Never send or pre-fill passwords in a real app.
      password: "",
      name: user.name,
      role: user.role,
    });
    setIsEditing(true);
  };

  const handleCancel = () => {
    setFormData(initialFormState);
    setIsEditing(false);
  }; // --- Submit/API Handlers (Applies to User Management CRUD) ---

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null); // Basic validation

    if (
      !formData.username ||
      !formData.name ||
      (!isEditing && !formData.password)
    ) {
      setError(
        "Please fill in all required fields (including password for new users)."
      );
      return;
    } // Prepare payload

    const payload = {
      username: formData.username,
      name: formData.name,
      role: formData.role,
    }; // Include password only if it's a new user or if password field was typed into
    if (!isEditing || formData.password) {
      payload.password = formData.password;
    }

    try {
      if (isEditing) {
        // Update user
        await updateUser(formData.id, payload);
      } else {
        // Create user
        await createUser(payload);
      }
      fetchUsers(); // Refresh list
      handleCancel(); // Reset form
    } catch (e) {
      setError(`Operation failed: ${e.message}`);
      console.error("Submit User Error:", e);
    }
  };

  const handleDeleteConfirm = (userId) => {
    setDialog({
      show: true,
      title: "Confirm Deletion",
      message:
        "Are you sure you want to delete this user? This cannot be undone.",
      onConfirm: () => handleDelete(userId),
      onCancel: () => setDialog({ show: false }),
    });
  };

  const handleDelete = async (userId) => {
    setDialog({ show: false });
    setError(null);
    try {
      await deleteUser(userId);
      fetchUsers(); // Refresh list
    } catch (e) {
      setError(`Deletion failed: ${e.message}`);
      console.error("Delete User Error:", e);
    }
  }; // --- Component Render ---

  // 1. Render the 'My Account' view if the active view is not "User Management"
  if (!isUserManagement) {
    return (
      <div className="space-y-8">
        <h2 className="text-3xl font-extrabold mb-6 text-indigo-800 border-b-4 border-cyan-400 pb-2">
          👤 My Account Settings
        </h2>
        <div className="bg-gray-50 p-6 rounded-xl shadow-lg border border-gray-100">
          <h3 className="text-xl font-bold mb-4 text-indigo-700">
            Update Your Personal Credentials
          </h3>
          {/* TODO: Implement a form here for the currently logged-in user 
                  to update their password and name (userRole and activeView are available). 
                */}
          <p className="text-gray-600">
            This section allows you to change your name and password. (Current
            role: **{userRole}**).
          </p>
        </div>
      </div>
    );
  }

  // 2. Render the 'User Management' view

  // Safety check for non-admin users attempting User Management
  if (userRole !== "Admin") {
    return (
      <div className="p-6 bg-red-100 border-l-4 border-red-500 text-red-700 font-semibold rounded-lg shadow-md">
        Access Denied. Only **Administrators** can manage users.{" "}
      </div>
    );
  }

  // Admin access granted, render the full User Management UI
  return (
    <div className="space-y-8">
      {" "}
      <h2 className="text-3xl font-extrabold mb-6 text-indigo-800 border-b-4 border-cyan-400 pb-2">
        👥 User Management{" "}
      </h2>{" "}
      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-100 rounded-lg shadow-md">
          {error}{" "}
        </div>
      )}
      {/* --- 1. User Form (Create/Edit) --- */}{" "}
      <div className="bg-gray-50 p-6 rounded-xl shadow-lg border border-gray-100">
        {" "}
        <h3 className="text-xl font-bold mb-4 text-indigo-700">
          {isEditing ? "✏️ Edit User" : "➕ Create New User"}{" "}
        </h3>{" "}
        <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
          {/* Username */}{" "}
          <div>
            {" "}
            <label className="block text-sm font-semibold text-gray-700">
              Username{" "}
            </label>{" "}
            <input
              type="text"
              name="username"
              value={formData.username}
              onChange={handleFormChange}
              required
              className="w-full border-gray-300 p-2 rounded-lg mt-1 focus:ring-cyan-500 focus:border-cyan-500 shadow-sm"
              disabled={isEditing} // Prevent changing username during edit
            />{" "}
          </div>
          {/* Name */}{" "}
          <div>
            {" "}
            <label className="block text-sm font-semibold text-gray-700">
              Full Name{" "}
            </label>{" "}
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleFormChange}
              required
              className="w-full border-gray-300 p-2 rounded-lg mt-1 focus:ring-cyan-500 focus:border-cyan-500 shadow-sm"
            />{" "}
          </div>
          {/* Password */}{" "}
          <div>
            {" "}
            <label className="block text-sm font-semibold text-gray-700">
              Password {isEditing && "(Leave blank to keep current)"}{" "}
            </label>{" "}
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleFormChange} // Required only for new users
              required={!isEditing}
              className="w-full border-gray-300 p-2 rounded-lg mt-1 focus:ring-cyan-500 focus:border-cyan-500 shadow-sm"
            />{" "}
          </div>
          {/* Role */}{" "}
          <div>
            {" "}
            <label className="block text-sm font-semibold text-gray-700">
              Role{" "}
            </label>{" "}
            <select
              name="role"
              value={formData.role}
              onChange={handleFormChange}
              className="w-full border-gray-300 p-2 rounded-lg mt-1 focus:ring-cyan-500 focus:border-cyan-500 shadow-sm"
            >
              <option value="Waiter">Waiter</option>
              <option value="Admin">Admin</option>{" "}
            </select>{" "}
          </div>
          {/* Action Buttons */}{" "}
          <div className="col-span-2 flex space-x-3 mt-4">
            {" "}
            <button
              type="submit"
              className="px-6 py-2 font-bold text-white rounded-lg transition duration-200 shadow-md flex items-center" // Uses distinct primary color based on action
              style={{
                backgroundColor: isEditing ? "#06b6d4" : "#4f46e5", // cyan-600 or indigo-600
                hover: isEditing ? "#0891b2" : "#4338ca",
              }}
            >
              {isEditing ? "Save Changes" : "Create User"}{" "}
            </button>{" "}
            {isEditing && (
              <button
                type="button"
                onClick={handleCancel}
                className="px-6 py-2 bg-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-gray-300 transition duration-200"
              >
                Cancel Edit{" "}
              </button>
            )}{" "}
          </div>{" "}
        </form>{" "}
      </div>
      {/* --- 2. User List Table --- */}{" "}
      <h3 className="text-2xl font-bold pt-4 text-indigo-800 border-b pb-2">
        Active System Users{" "}
      </h3>{" "}
      {isLoading ? (
        <p className="text-indigo-600 font-medium">Loading user list...</p>
      ) : (
        <div className="overflow-x-auto shadow-xl rounded-xl border border-gray-200">
          {" "}
          <table className="min-w-full divide-y divide-gray-200">
            {/* Table Header (High Contrast) */}{" "}
            <thead className="bg-indigo-700 text-white">
              {" "}
              <tr>
                {" "}
                <th className="px-6 py-3 text-left text-xs font-bold uppercase tracking-wider">
                  ID{" "}
                </th>{" "}
                <th className="px-6 py-3 text-left text-xs font-bold uppercase tracking-wider">
                  Name{" "}
                </th>{" "}
                <th className="px-6 py-3 text-left text-xs font-bold uppercase tracking-wider">
                  Username{" "}
                </th>{" "}
                <th className="px-6 py-3 text-left text-xs font-bold uppercase tracking-wider">
                  Role{" "}
                </th>{" "}
                <th className="px-6 py-3 text-center text-xs font-bold uppercase tracking-wider">
                  Actions{" "}
                </th>{" "}
              </tr>{" "}
            </thead>
            {/* Table Body */}{" "}
            <tbody className="bg-white divide-y divide-gray-100">
              {" "}
              {users.map((user) => (
                <tr
                  key={user.id}
                  className="hover:bg-indigo-50 transition duration-150 ease-in-out"
                >
                  {" "}
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-indigo-900">
                    {user.id}{" "}
                  </td>{" "}
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                    {user.name}{" "}
                  </td>{" "}
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                    {user.username}{" "}
                  </td>{" "}
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    {" "}
                    <span
                      className={`px-3 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        user.role === "Admin"
                          ? "bg-cyan-100 text-cyan-800"
                          : "bg-indigo-100 text-indigo-800"
                      }`}
                    >
                      {user.role}{" "}
                    </span>{" "}
                  </td>
                  {/* Action Buttons */}{" "}
                  <td className="px-6 py-4 whitespace-nowrap text-center text-sm font-medium space-x-2">
                    {" "}
                    <button
                      onClick={() => handleEdit(user)}
                      className="text-indigo-600 hover:text-indigo-900 font-semibold transition duration-150"
                    >
                      Edit{" "}
                    </button>{" "}
                    <button
                      onClick={() => handleDeleteConfirm(user.id)}
                      className="text-red-600 hover:text-red-900 font-semibold transition duration-150"
                    >
                      Delete{" "}
                    </button>{" "}
                  </td>{" "}
                </tr>
              ))}{" "}
            </tbody>{" "}
          </table>{" "}
        </div>
      )}
      {/* Global Dialog Component */}{" "}
      <Dialog
        isOpen={dialog.show}
        title={dialog.title}
        message={dialog.message}
        onConfirm={dialog.onConfirm}
        onCancel={dialog.onCancel}
        confirmText="Yes, Delete"
        cancelText="No, Cancel"
        type="error"
      />{" "}
    </div>
  );
}

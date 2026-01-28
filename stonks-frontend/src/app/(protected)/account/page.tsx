/* eslint-disable @next/next/no-img-element */

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCurrentUser, logout, updateUser } from "@/api/authApi";
import { getWallets } from "@/api/stockApi";
import type { Wallet, User } from "@/api/types";

const AUTH_ENABLED = true; // <-- add this
export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValues, setEditValues] = useState({
    username: "",
    first_name: "",
    last_name: "",
    email: "",
  });

  useEffect(() => {
  const loadUserData = async () => {
    // DEV: don't call backend or redirect to login
    if (!AUTH_ENABLED) {
      setLoading(false);
      return;
    }

    try {
      // Fetch current user - this validates the session
      const userData = await getCurrentUser();
      setUser(userData);

      // Fetch wallets - optional, don't fail if this doesn't work
      try {
        const walletsData = await getWallets();
        setWallets(walletsData ?? []);
      } catch (e) {
        console.error("Failed to fetch wallets:", e);
        setWallets([]);
      }
    } catch (err) {
      // Not authenticated - redirect to login
      console.error("Authentication failed:", err);
      router.push("/login");
    } finally {
      setLoading(false);
    }
  };

  loadUserData();
}, [router]);


  // useEffect(() => {
  //   const loadUserData = async () => {
  //     try {
  //       // Fetch current user - this validates the session
  //       const userData = await getCurrentUser();
  //       setUser(userData);

  //       // Fetch wallets - optional, don't fail if this doesn't work
  //       try {
  //         const walletsData = await getWallets();
  //         setWallets(walletsData ?? []);
  //       } catch (e) {
  //         console.error("Failed to fetch wallets:", e);
  //         setWallets([]);
  //       }
  //     } catch (err) {
  //       // Not authenticated - redirect to login
  //       console.error("Authentication failed:", err);
  //       router.push("/login");
  //     } finally {
  //       setLoading(false);
  //     }
  //   };

  //   loadUserData();
  // }, [router]);



  const handleLogout = async () => {
    try {
      await logout();
      router.push("/login");
    } catch (err) {
      console.error("Logout failed: ", err);
      setError("Failed to logout. Please try again.");
    }
  };

  const handleChangePassword = () => {
    // TODO: Implement change password functionality
    alert("Change password functionality coming soon");
  };

  const handleDeleteAccount = () => {
    // TODO: Implement delete account functionality
    if (confirm("Are you sure you want to delete your account? This action cannot be undone.")) {
      alert("Delete account functionality coming soon");
    }
  };

  const handleEditClick = (field: string) => {
    setEditingField(field);
    if (user) {
      setEditValues({
        username: user.username || "",
        first_name: user.first_name || "",
        last_name: user.last_name || "",
        email: user.email || "",
      });
    }
  };

  const handleSaveEdit = async (field: string) => {
    const value = editValues[field as keyof typeof editValues].trim();

    if (!value) {
      setError(`${field.replace("_", " ").replace(/\b\w/g, c => c.toUpperCase())} cannot be empty.`);
      return;
    }

    try {
      setError("");
      const updates: Record<string, string> = {
        [field]: value,
      };
      const updatedUser = await updateUser(updates);
      setUser(updatedUser);
      setEditingField(null);
    } catch (err) {
      console.error("Edit failed: ", err);
      setError("Failed to update field. Please try again.");
    }
  };

  const handleCancelEdit = () => {
    setEditingField(null);
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-950">
        <p className="text-lg text-gray-100">Loading account…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-gray-100 p-8">
      {/* Error Message */}
      {error && (
        <div className="bg-red-900/40 border border-red-500 text-red-200 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {/* Account Details Section */}
      <div className="bg-gray-600 rounded-2xl p-12 shadow-2xl">
        <h2 className="text-4xl font-bold mb-8">Account Details</h2>
        
        <div className="flex gap-12">
          {/* Left side - Form fields */}
          <div className="flex-1 space-y-6">
            {/* Username */}
            <div>
              <label className="block text-white font-semibold mb-2">Username</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={editingField === "username" ? editValues.username : user?.username || ""}
                  onChange={(e) => setEditValues({ ...editValues, username: e.target.value })}
                  readOnly={editingField !== "username"}
                  className={`flex-1 px-4 py-3 rounded-full font-semibold focus:outline-none ${
                    editingField === "username"
                      ? "bg-gray-300 text-gray-900 cursor-text"
                      : "bg-gray-400 text-gray-700 cursor-default"
                  }`}
                />
                {editingField === "username" ? (
                  <div className="flex gap-1">
                    <button
                      onClick={() => handleSaveEdit("username")}
                      className="text-green-600 hover:text-green-700 transition-colors cursor-pointer font-semibold"
                    >
                      ✓
                    </button>
                    <button
                      onClick={handleCancelEdit}
                      className="text-red-600 hover:text-red-700 transition-colors cursor-pointer font-semibold"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => handleEditClick("username")}
                    className="text-gray-700 hover:text-gray-900 transition-colors cursor-pointer"
                  >
                    ✏️
                  </button>
                )}
              </div>
            </div>

            {/* First Name */}
            <div>
              <label className="block text-white font-semibold mb-2">First Name</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={editingField === "first_name" ? editValues.first_name : user?.first_name || ""}
                  onChange={(e) => setEditValues({ ...editValues, first_name: e.target.value })}
                  readOnly={editingField !== "first_name"}
                  placeholder="Scott"
                  className={`flex-1 px-4 py-3 rounded-full font-semibold focus:outline-none placeholder:text-gray-600 ${
                    editingField === "first_name"
                      ? "bg-gray-300 text-gray-900 cursor-text"
                      : "bg-gray-400 text-gray-700 cursor-default"
                  }`}
                />
                {editingField === "first_name" ? (
                  <div className="flex gap-1">
                    <button
                      onClick={() => handleSaveEdit("first_name")}
                      className="text-green-600 hover:text-green-700 transition-colors cursor-pointer font-semibold"
                    >
                      ✓
                    </button>
                    <button
                      onClick={handleCancelEdit}
                      className="text-red-600 hover:text-red-700 transition-colors cursor-pointer font-semibold"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => handleEditClick("first_name")}
                    className="text-gray-700 hover:text-gray-900 transition-colors cursor-pointer"
                  >
                    ✏️
                  </button>
                )}
              </div>
            </div>

            {/* Last Name */}
            <div>
              <label className="block text-white font-semibold mb-2">Last Name</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={editingField === "last_name" ? editValues.last_name : user?.last_name || ""}
                  onChange={(e) => setEditValues({ ...editValues, last_name: e.target.value })}
                  readOnly={editingField !== "last_name"}
                  placeholder="Rixner"
                  className={`flex-1 px-4 py-3 rounded-full font-semibold focus:outline-none placeholder:text-gray-600 ${
                    editingField === "last_name"
                      ? "bg-gray-300 text-gray-900 cursor-text"
                      : "bg-gray-400 text-gray-700 cursor-default"
                  }`}
                />
                {editingField === "last_name" ? (
                  <div className="flex gap-1">
                    <button
                      onClick={() => handleSaveEdit("last_name")}
                      className="text-green-600 hover:text-green-700 transition-colors cursor-pointer font-semibold"
                    >
                      ✓
                    </button>
                    <button
                      onClick={handleCancelEdit}
                      className="text-red-600 hover:text-red-700 transition-colors cursor-pointer font-semibold"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => handleEditClick("last_name")}
                    className="text-gray-700 hover:text-gray-900 transition-colors cursor-pointer"
                  >
                    ✏️
                  </button>
                )}
              </div>
            </div>

            {/* Email Address */}
            <div>
              <label className="block text-white font-semibold mb-2">Email Address</label>
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  value={editingField === "email" ? editValues.email : user?.email || ""}
                  onChange={(e) => setEditValues({ ...editValues, email: e.target.value })}
                  readOnly={editingField !== "email"}
                  className={`flex-1 px-4 py-3 rounded-full font-semibold focus:outline-none ${
                    editingField === "email"
                      ? "bg-gray-300 text-gray-900 cursor-text"
                      : "bg-gray-400 text-gray-700 cursor-default"
                  }`}
                />
                {editingField === "email" ? (
                  <div className="flex gap-1">
                    <button
                      onClick={() => handleSaveEdit("email")}
                      className="text-green-600 hover:text-green-700 transition-colors cursor-pointer font-semibold"
                    >
                      ✓
                    </button>
                    <button
                      onClick={handleCancelEdit}
                      className="text-red-600 hover:text-red-700 transition-colors cursor-pointer font-semibold"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => handleEditClick("email")}
                    className="text-gray-700 hover:text-gray-900 transition-colors cursor-pointer"
                  >
                    ✏️
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right side - Action buttons */}
          <div className="flex flex-col gap-4 justify-center">
            <button
              onClick={handleLogout}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-lg transition-colors whitespace-nowrap"
            >
              Logout
            </button>
            <button
              onClick={handleChangePassword}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-lg transition-colors whitespace-nowrap"
            >
              Change Password
            </button>
            <button
              onClick={handleDeleteAccount}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-lg transition-colors whitespace-nowrap"
            >
              Delete Account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

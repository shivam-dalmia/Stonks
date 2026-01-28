import { User } from './types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const USE_MOCK_DATA = false; // set true if you wanna fake /users/me too


export async function getCurrentUser(): Promise<User> {
  if (USE_MOCK_DATA) {
    return {
      username: "demo-user",
      email: "demo@example.com",
      first_name: "demo-first",
      last_name: "demo-last",
      pfp_url: "",
    };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/users/me`, {
      method: 'GET',
      credentials: "include",
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      if (res.status === 401) {
        throw new Error("Not authenticated");
      }
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || "Failed to fetch user data");
    }

    return await res.json();
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Failed to fetch user data");
  }
}

export async function isAuthenticated(): Promise<boolean> {
  try {
    await getCurrentUser();
    return true;
  } catch {
    return false;
  }
}

export function getGoogleLoginUrl(): string {
  return `${API_BASE_URL}/auth/google/login`;
}

export async function logout(): Promise<void> {
  // - Tell backend to invalidate session
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
  } catch (e) {
    console.error("Error calling /auth/logout", e); 
  }

  //  - Clear local cookie as a safety net
  if (typeof window !== "undefined") {
    document.cookie =
      "session_id=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;"; 
  }
}

export async function updateUser(userUpdates: {
  username?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  pfp_url?: string;
}): Promise<User> {
  if (USE_MOCK_DATA) {
    return {
      username: userUpdates.username || "demo-user",
      email: userUpdates.email || "demo@example.com",
      first_name: userUpdates.first_name || "",
      last_name: userUpdates.last_name || "",
      pfp_url: userUpdates.pfp_url || "",
    };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/users/me`, {
      method: 'PATCH',
      credentials: "include",
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(userUpdates),
    });

    if (!res.ok) {
      if (res.status === 401) {
        throw new Error("Not authenticated");
      }
      const errorData = await res.json().catch(() => ({}));
      console.error("Backend error:", errorData);
      throw new Error(errorData.detail || "Failed to update user data");
    }

    return await res.json();
  } catch (error) {
    console.error("Update user error:", error);
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Failed to update user data");
  }
}

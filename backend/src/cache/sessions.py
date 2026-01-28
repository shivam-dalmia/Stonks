"""
This file defines a basic in-memory data cache for mapping session IDs to user IDs.
It acts as a simple session management store.
"""

from typing import Dict, Optional

# Type Alias
SessionStore = Dict[str, str]


class SessionMapper:
    """
    Class for managing the in-memory mapping of session_id (str) to user_id (str).

    Structure: **map (session_id: str) -> user_id (str)**.
    Provides basic CRUD (Create, Read, Delete) operations.
    """

    def __init__(self):
        self._session_map: SessionStore = {}

    def map_session(self, session_id: str, user_id: str) -> None:
        """
        Creates or updates a session-to-user mapping.
        """
        if not session_id or not user_id:
            raise ValueError("session_id and user_id must be non-empty strings.")

        self._session_map[session_id] = user_id
        # print(f"Mapped session_id: {session_id} to user_id: {user_id}")

    def get_user_id(self, session_id: str) -> Optional[str]:
        """
        Retrieves the user_id associated with a given session_id.
        Returns None if the session_id is not found.
        """
        return self._session_map.get(session_id)

    def unmap_session(self, session_id: str) -> bool:
        """
        Removes a session-to-user mapping.
        Returns True if the session was found and removed, False otherwise.
        """
        if session_id in self._session_map:
            del self._session_map[session_id]
            # print(f"Unmapped session_id: {session_id}")
            return True
        # print(f"Attempted to unmap non-existent session_id: {session_id}")
        return False

    def clear_all_sessions(self) -> int:
        """
        Clears all stored session mappings.
        Returns the count of sessions removed.
        """
        count = len(self._session_map)
        self._session_map.clear()
        # print(f"Cleared {count} session mappings.")
        return count

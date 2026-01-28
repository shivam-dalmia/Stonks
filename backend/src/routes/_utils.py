"""
This file contains functions that are shared among multiple routes
"""

from fastapi import HTTPException, Request, status

from ..cache import session_cache


def verify_session_cookie_and_get_user_id(request: Request):
    """
    A dependency function that retrieves the user from the session cookie.
    """
    session_id = request.cookies.get("session_id")
    if not session_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated"
        )

    # Look up user_id from session_id using session_cache
    # NOTE: comment out the below code and return the session_id if you don't want to deal with
    # authentication.
    user_id = session_cache.get_user_id(session_id)
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session"
        )
    return user_id
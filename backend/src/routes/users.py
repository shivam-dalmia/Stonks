"""
This is the main entrypoint for users routes.
"""

from fastapi import APIRouter, Depends, HTTPException, Request, status


from ._utils import verify_session_cookie_and_get_user_id
from ..models.users import MeResponse, UpdateUserRequest
from ..models import ErrorResponse
from ..database.users import UsersTable  # type: ignore


### Load Environment ###

# Nothing for now :)

### Setup Router ###

router = APIRouter(tags=["Users"])


# Get the Bigtable-backed UsersTable from app.state
def get_users_table(request: Request) -> UsersTable:
    db = getattr(request.app.state, "stonks_db", None)
    if db is None:
        raise RuntimeError("StonksDatabase not initialized on app.state.stonks_db")
    return db.users_table


### GET Requests ###
@router.get(
    "/users/me",
    response_model=MeResponse,
    summary="Profile retrieval",
    responses={
        200: {"model": MeResponse, "description": "Current user's profile."},
        401: {
            "model": ErrorResponse,
            "description": "Invalid session or authentication failed.",
        },
        404: {"model": ErrorResponse, "description": "User not found."},
    },
)
def read_users_me(
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
    users_table: UsersTable = Depends(get_users_table),
):
    """
    GET /api/users/me

    Returns the current user's profile.
    """
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated"
        )

    record = users_table.get_user(user_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found"
        )

    return MeResponse(
        username=record.get("username") or "",
        email=record.get("email") or "",
        first_name=record.get("first_name") or "",
        last_name=record.get("last_name") or "",
        pfp_url=record.get("pfp_url") or "",
    )


### PUT Requests ###

# None for now :)


### POST Requests ###

# None for now :)


### PATCH Requests ###

@router.patch(
        "/users/me",
        response_model=MeResponse,
        summary="Update user profile",
        responses={
            200: {"model": MeResponse, "description": "User profile updated successfully."},
            401: {"model": ErrorResponse, "description": "Invalid session or authentication failed."},
            404: {"model": ErrorResponse, "description": "User not found."},
        })
def update_users_me(
    update_request: UpdateUserRequest,
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
    users_table: UsersTable = Depends(get_users_table),
):
    """
    PATCH /api/users/me
    
    Updates the current user's profile with provided fields.
    Only fields that are provided (not null) will be updated.
    """
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    # Check if user exists
    record = users_table.get_user(user_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    # Update the user with provided fields
    users_table.update_user(
        user_id,
        username=update_request.username,
        email=update_request.email,
        first_name=update_request.first_name,
        last_name=update_request.last_name,
        pfp_url=update_request.pfp_url,
    )

    # Fetch and return the updated user record
    updated_record = users_table.get_user(user_id)
    if updated_record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found after update")

    return MeResponse(
        username=updated_record.get("username") or "",
        email=updated_record.get("email") or "",
        first_name=updated_record.get("first_name") or "",
        last_name=updated_record.get("last_name") or "",
        pfp_url=updated_record.get("pfp_url") or "",
    )


### DELETE Requests ###

# None for now :)

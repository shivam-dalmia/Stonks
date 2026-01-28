"""
This file contains the pydantic models for the fastapi users routes.
"""

from pydantic import BaseModel
from typing import Optional

### Request Models ###

class UpdateUserRequest(BaseModel):
    """
    Request model for updating user information.
    """
    username: Optional[str] = None
    email: Optional[str] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    pfp_url: Optional[str] = None

### Response Models ###


class MeResponse(BaseModel):
    """
    Response for getting user information success.
    """

    username: str
    email: str
    first_name: str
    last_name: str
    pfp_url: str

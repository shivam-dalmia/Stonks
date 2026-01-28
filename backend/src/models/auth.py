"""
This file contains the pydantic models for the fastapi auth routes.
"""

from pydantic import BaseModel

### Request Models ###

### Response Models ###


class LoginResponse(BaseModel):
    """
    Response for login authentication success.
    """

    message: str

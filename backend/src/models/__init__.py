from pydantic import BaseModel

### Universal Request Models ###

### Universal Response Models ###


class ErrorResponse(BaseModel):
    """
    Standard error response format.
    """

    error: str

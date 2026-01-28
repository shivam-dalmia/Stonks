import pytest
from fastapi import HTTPException, status
from fastapi import Request
from unittest.mock import MagicMock, patch

# Import the function to test
from backend.src.routes._utils import verify_session_cookie_and_get_user_id

def make_request_with_cookie(session_id):
    mock_request = MagicMock(spec=Request)
    mock_request.cookies = {"session_id": session_id}
    return mock_request

def test_no_session_cookie():
    request = make_request_with_cookie(None)
    with pytest.raises(HTTPException) as exc:
        verify_session_cookie_and_get_user_id(request)
    assert exc.value.status_code == status.HTTP_401_UNAUTHORIZED
    assert exc.value.detail == "Not authenticated"

def test_invalid_session_id():
    request = make_request_with_cookie("invalid_session")
    with patch("backend.src.cache.session_cache.get_user_id", return_value=None):
        with pytest.raises(HTTPException) as exc:
            verify_session_cookie_and_get_user_id(request)
        assert exc.value.status_code == status.HTTP_401_UNAUTHORIZED
        assert exc.value.detail == "Invalid session"

def test_valid_session_id():
    request = make_request_with_cookie("valid_session")
    with patch("backend.src.cache.session_cache.get_user_id", return_value="user123"):
        user_id = verify_session_cookie_and_get_user_id(request)
        assert user_id == "user123"

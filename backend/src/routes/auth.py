"""
This is the main entrypoint for auth routes.
"""

import os
import secrets
import uuid
import logging

from dotenv import load_dotenv
from fastapi import APIRouter, Response, Request, HTTPException, status, Cookie
from starlette.responses import RedirectResponse

from google_auth_oauthlib.flow import Flow
from google.oauth2 import id_token
from google.auth.transport.requests import Request as GoogleRequest

from ..models.auth import LoginResponse
from ..models import ErrorResponse
from ..database import stonks_database
from ..cache import session_cache

ENV = os.environ.get("ENV", "dev")
FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:3000/dashboard")

### Load Environment ###

load_dotenv()

CLIENT_SECRETS_FILE = os.environ.get("CLIENT_SECRETS_FILE")
SCOPES = os.environ.get("SCOPES")
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID")

### Setup Router ###

router = APIRouter()
logger = logging.getLogger(__name__)

### GET Requests ###


@router.get("/auth/google/login")
async def google_login(request: Request):
    """
    Initiates the Google OAuth 2.0 flow.
    """
    flow = Flow.from_client_secrets_file(
        CLIENT_SECRETS_FILE,
        scopes=SCOPES.split(";"),
        redirect_uri=request.url_for("google_callback"),
    )
    authorization_url, state = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="select_account",  # force selection of account for login prompt
    )

    # Store the state in the session to prevent CSRF attacks
    request.session["state"] = state

    return RedirectResponse(authorization_url)


@router.get(
    "/auth/google/callback",
    response_model=LoginResponse,
    summary="Google OAuth2 callback and session creation",
    responses={
        200: {
            "model": LoginResponse,
            "description": "Authentication successful. Session cookie set.",
        },
        401: {
            "model": ErrorResponse,
            "description": "Invalid Google ID Token or authentication failed.",
        },
    },
)
async def google_callback(request: Request, response: Response, code: str):
    """
    This endpoint is called by Google after the user authenticates.
    It receives the authorization code, exchanges it for a token,
    and then verifies the ID token.
    """
    # Verify the state from the session to prevent CSRF attacks
    if request.query_params.get("state") != request.session.get("state"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="State mismatch, potential CSRF attack",
        )

    flow = Flow.from_client_secrets_file(
        CLIENT_SECRETS_FILE,
        scopes=SCOPES.split(";"),
        redirect_uri=request.url_for("google_callback"),
    )

    # Exchange the authorization code for a token
    flow.fetch_token(code=code)

    # Get the ID token from the credentials
    id_token_from_google = flow.credentials.id_token

    # Verify the ID Token
    try:
        # The verify_oauth2_token method handles all the heavy lifting:
        # - Verifies the signature using Google's public keys.
        # - Checks the 'aud' claim to ensure the token is for your app.
        # - Checks the 'exp' claim to ensure it's not expired.
        # - Checks the 'iss' claim to ensure it's from Google.
        claims = id_token.verify_oauth2_token(
            id_token_from_google,
            GoogleRequest(),
            GOOGLE_CLIENT_ID,
            clock_skew_in_seconds=10,
        )

        # Claims now contains the user's information
        user_id = claims["sub"]
        user_email = claims.get("email")
        user_name = claims.get("name")
        user_pfp_url = claims.get("picture")
        print(f"User '{user_email}' authenticated successfully with Google.")
        print(f"claims: {claims}")

    except Exception as e:
        # The token is invalid, likely tampered with or expired
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid Google ID Token: {str(e)}",
        )

    # Look up the user by user_id (Google sub)
    user = stonks_database.users_table.get_user(user_id)
    if not user:
        # Create user if not found
        stonks_database.users_table.upsert_user(
            google_sub=user_id,
            email=user_email,
            username=user_name,
            pfp_url=user_pfp_url,
        )
        user = stonks_database.users_table.get_user(user_id)
        print(f"Created new user in database: {user_email}")
    else:
        print(f"User already exists in database: {user_email}")

    # Ensure the user has at least one wallet; create a default if none exist.
    wallets = stonks_database.wallets_table.list_wallets(user_id)
    if len(wallets) == 0:
        default_wallet_uuid = str(uuid.uuid4())
        default_wallet_name = "Default Wallet"
        default_starting_cash = 100000.0
        try:
            stonks_database.wallets_table.create_wallet(
                user_sub=user_id,
                wallet_uuid=default_wallet_uuid,
                name=default_wallet_name,
                starting_cash=default_starting_cash,
            )
            print(
                f"Default wallet created for {user_email}: {default_wallet_uuid}"
            )
        except Exception as e:
            logger.exception("Default wallet creation failed", extra={"user_sub": user_id})
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to create default wallet: {e}",
            )

    print(f"Logging in user: {user}")

    session_id = secrets.token_hex(32)
    session_cache.map_session(session_id, user_id)
    print(f"Created server-side session in cache: {session_id}")

    # change this to remote when deploy
    # ... after you have session_id and have mapped it in session_cache ...

    # - single redirect response, cookie secure flag based on ENV
    redirect = RedirectResponse(url=FRONTEND_URL)
    redirect.set_cookie(
        key="session_id",
        value=session_id,
        httponly=True,
        secure=(ENV != "dev"),  #  (Secure only when not dev)
        samesite="lax",
    )
    return redirect

    # return LoginResponse(message="Authentication successful. Session cookie set.")


### PUT Requests ###

# None for now :)


### POST Requests ###


@router.post(
    "/auth/logout",
    summary="Log out by invalidating the session",
)
async def logout(session_id: str | None = Cookie(default=None)):
    """Invalidate the current session and clear the session_id cookie."""
    if session_id:
        session_cache.unmap_session(session_id)

    resp = Response(
        content='{"detail":"logged out"}',
        media_type="application/json",
    )
    resp.set_cookie(
        key="session_id",
        value="",
        httponly=True,
        secure=(ENV != "dev"),
        samesite="lax",
        max_age=0,
    )
    return resp


### PATCH Requests ###

# None for now :)


### DELETE Requests ###

# None for now :)

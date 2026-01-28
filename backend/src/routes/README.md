## Routes Directory

This directory contains all FastAPI route definitions for the backend API. Each file corresponds to a set of related endpoints, handling requests and responses for specific resources or features.

### Overview

- **auth.py**: Handles authentication, including Google OAuth 2.0 login and session management.
- **market.py**: Provides endpoints for market data, such as OHLCV bar retrieval for symbols.
- **transactions.py**: Manages transaction history and related operations for user wallets.
- **users.py**: User profile endpoints, including current user info retrieval.
- **wallets.py**: Endpoints for wallet management, including listing and fetching wallets.
- **_utils.py**: Shared utility functions and dependencies (e.g., session verification).

---

### Route Modules

#### auth.py
- **/auth/google/login**: Initiates Google OAuth 2.0 flow for user authentication.
- Utilizes environment variables for secrets and client configuration.

#### market.py
- **/market/bars**: Retrieve market bar data (OHLCV) for one or more symbols.
- Requires authentication via session cookie.

#### transactions.py
- **/transactions**: Get transaction history for a wallet, filtered by time range.
- Requires authentication and wallet ownership.

#### users.py
- **/users/me**: Returns the current user's profile information.
- Requires authentication.

#### wallets.py
- **/wallets**: Retrieve one or all wallets for the current user. Optionally filter by wallet ID.
- Requires authentication.

#### _utils.py
- Contains shared dependencies and helper functions, such as `verify_session_cookie_and_get_user_id` for session validation.

---

### Usage

Import and include these routers in your FastAPI application to expose the API endpoints. Each route is protected as needed and returns structured response models.

---

For more details, see the docstrings and comments in each route file.

# Backend Source Directory

This directory contains the source code for the Stonks backend API, which provides endpoints for stock portfolio management, market data retrieval, user authentication, and more. The backend is built with FastAPI and is organized into several modules for clarity and maintainability.

## Main Entrypoint
- **main.py**: Initializes the FastAPI application, loads environment variables, sets up middleware, and mounts all API routes.

## Modules

### cache/
- **data_cache.py**: Implements an in-memory cache for OHLCV (Open, High, Low, Close, Volume) market data, supporting efficient range queries.
- **sessions.py**: Manages session-to-user mappings for basic session management.

### database/
- **transactions.py**: Describes the schema for transaction records, including symbol, quantity, and price.
- **users.py**: Describes the schema for user records, including username, email, and profile picture URL.
- **wallets.py**: Describes the schema for wallet records, including wallet details, cash, market value, and holdings.

### jobs/
- **alpaca_poller.py**: Contains logic to periodically query Alpaca for OHLCV data for tracked symbols and update the cache.

### models/
- **auth.py**: Pydantic models for authentication-related API responses.
- **market.py**: Pydantic models for market data endpoints, including bar data points and responses.
- **transactions.py**: Pydantic models for transaction requests and history items.
- **users.py**: Pydantic models for user profile responses.
- **wallets.py**: Pydantic models for wallet creation and wallet data responses.

### routes/
- **auth.py**: Implements authentication routes, including Google OAuth login and session management.
- **market.py**: Implements market data routes, such as retrieving OHLCV bar data for symbols.
- **transactions.py**: Implements transaction routes for viewing and executing trades.
- **users.py**: Implements user profile routes.
- **wallets.py**: Implements wallet management routes for creating and retrieving wallets.
- **_utils.py**: Shared utility functions for route authentication and session verification.

## How to Use
- Start the backend server using `main.py`. (or scripts/start_server.sh)
- API endpoints are organized by resource: `/auth`, `/market`, `/transactions`, `/users`, `/wallets`.
- Data is cached and managed in-memory for performance, with periodic updates from external sources (e.g., Alpaca).

## Folder Structure
- Each subfolder contains a `README.md` for further details.
- All business logic, models, and route handlers are separated for modularity and ease of testing.

---
For more details, see the individual Python files and route documentation.

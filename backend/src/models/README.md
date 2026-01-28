# Models Directory

This directory contains Pydantic models used throughout the backend API. Each file defines models for a specific set of API routes.

## Files and Their Models

### auth.py
- **Purpose:** Models for authentication routes.
- **Main Model:** `LoginResponse` — Response for successful login authentication.

### market.py
- **Purpose:** Models for market data routes.
- **Main Models:**
  - `BarDataPoint` — Represents a single historical market bar (OHLCV).
  - `BarsResponse` — Response containing historical bar data for a symbol.

### transactions.py
- **Purpose:** Models for transaction-related routes.
- **Main Models:**
  - `TransactionRequest` — Request body for executing a stock transaction (buy/sell).
  - `TransactionHistoryItem` — Represents a single transaction in the history.

### users.py
- **Purpose:** Models for user-related routes.
- **Main Model:** `MeResponse` — Response for user information.

### wallets.py
- **Purpose:** Models for wallet/account routes.
- **Main Models:**
  - `NewWalletRequest` — Request body for creating a new wallet.
  - `Wallet` — Represents a financial wallet/account and its holdings.

---
Each model is designed to validate and structure data for FastAPI endpoints. See individual files for detailed docstrings and attribute descriptions.

## Database Module

This directory contains the database table abstractions for the Stonks backend, using Google Bigtable as the underlying storage. Each table is represented by a Python class with methods for common operations.

### Tables

#### UsersTable (`users.py`)
- **Row Key:** `USER#<google_sub>`
- **Fields:** `username`, `email`, `pfp_url`, `createdTs`, `lastLoginTs`
- **Main Methods:**
	- `upsert_user`: Create or update a user record on login.

#### WalletsTable (`wallets.py`)
- **Row Key:** `USER#<sub>#WALLET#<wallet_uuid>`
- **Fields:** `wallet_uuid`, `name`, `starting_cash`, `cash`, `total_market_value`, `time_of_last_update`, `current_holdings`
- **Notes:**
	- `current_holdings` is a dict mapping symbol to `{qnty, price at update}`.
	- Can return a list of wallets for a user, compute total equity, and update market value incrementally.
- **Main Methods:**
	- `create_wallet`: Create a new wallet for a user.
	- `list_wallets`: List all wallets for a user.
	- `get_wallet_by_uuid`: Fetch wallet details by wallet UUID.

#### TransactionsTable (`transactions.py`)
- **Row Key:** `WALLET#<wallet_uuid>#<rev_ts>#<event_uuid>`
- **Fields:** `symbol`, `side`, `qty`, `price`, `orderId`
- **Main Methods:**
	- `add_transaction`: Append a new transaction record for a wallet.
	- `list_recent_transactions`: List recent transactions for a wallet (reverse-time order).

---

Refer to each table's Python file for implementation details and additional methods.

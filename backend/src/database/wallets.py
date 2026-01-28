from datetime import datetime, timezone
import json
from google.cloud.bigtable import row_set


class WalletsTable:
    def __init__(self, db_instance):
        """
        wallets	USER#<sub>#WALLET#<wallet_uuid>
            wallet_uuid, name, starting_cash, cash, total_market_value, time_of_last_update, current_holdings

        notes
            current_holdings is a dict mapping symbol to {qnty, price at update}
            Can return a list of wallets for a given user since we row keys are sorted by user.
            Can return a summary of the wallet by querying the relevant fields, updating with a query to transactions, and updating this table.
            Can compute total equity as cash + total_market_value
            Can compute the total_market_value as sum over i of quantity_i times price_i where i is a stock
            Can do an incremental update as: change in total_market_value = quantity_i times (new_price_i - old_price_i)
        """
        self.table = db_instance.table("wallets")

        # Check if the table exists and create it if it doesn't
        if not self.table.exists():
            # Define the column families
            column_families = {
                "wallet_data": None,  # For wallet information
                "lookup_data": None,  # For wallet-to-user mapping
            }

            # Create the table with the defined column families
            self.table.create(column_families=column_families)

    def create_wallet(
        self, user_sub: str, wallet_uuid: str, name: str, starting_cash: float
    ) -> None:
        """
        Create a new wallet and corresponding wallet lookup entry.

        Wallet row key: USER#<user_sub>#WALLET#<wallet_uuid>
        Lookup row key: WALLET#<wallet_uuid>
        Fields: wallet_uuid, name, starting_cash, cash, total_market_value, time_of_last_update, current_holdings, created_timestamp
        """
        # Create the wallet row
        wallet_row_key = f"USER#{user_sub}#WALLET#{wallet_uuid}".encode("utf-8")
        wallet_row = self.table.direct_row(wallet_row_key)

        # Create the lookup row
        lookup_row_key = f"WALLET#{wallet_uuid}".encode("utf-8")
        lookup_row = self.table.direct_row(lookup_row_key)

        now = datetime.now(timezone.utc).isoformat()

        # Set wallet data
        wallet_row.set_cell("wallet_data", "wallet_uuid", wallet_uuid.encode("utf-8"))
        wallet_row.set_cell("wallet_data", "name", name.encode("utf-8"))
        wallet_row.set_cell(
            "wallet_data", "starting_cash", str(starting_cash).encode("utf-8")
        )
        wallet_row.set_cell(
            "wallet_data", "cash", str(starting_cash).encode("utf-8")
        )  # Initially cash = starting_cash
        wallet_row.set_cell(
            "wallet_data", "total_market_value", "0.0".encode("utf-8")
        )  # Initially no holdings
        wallet_row.set_cell(
            "wallet_data",
            "time_of_last_update",
            str(int(datetime.now(timezone.utc).timestamp())).encode("utf-8"),
        )
        wallet_row.set_cell(
            "wallet_data", "current_holdings", "{}".encode("utf-8")
        )  # Empty holdings dict
        wallet_row.set_cell("wallet_data", "created_timestamp", now.encode("utf-8"))

        # Set lookup data (maps wallet_uuid to user_sub)
        lookup_row.set_cell("lookup_data", "user_sub", user_sub.encode("utf-8"))
        lookup_row.set_cell("lookup_data", "created_timestamp", now.encode("utf-8"))

        # Commit both rows
        wallet_row.commit()
        lookup_row.commit()

    def delete_wallet(self, user_sub: str, wallet_uuid: str):
        """
        Delete a wallet from the specified user's list of wallets
        """
        row_key = f"USER#{user_sub}#WALLET#{wallet_uuid}"

        row = self.table.direct_row(row_key)
        row.delete()  # delete entire row
        row.commit()  # execute mutation

    def _parse_wallet_row(self, row) -> dict:
        """
        Convert a Bigtable wallet row into a clean Python dictionary.
        Args:
            row: A google.cloud.bigtable.row.Row object representing a wallet row.
        Returns:
            dict: Parsed wallet metadata.
        """
        # Get all cell values stored under the 'wallet_data' column family
        cells = row.cells.get("wallet_data", {})

        def get_val(field: str, cast=str):
            """
            Helper to safely extract a field from the wallet_data family.
            - Looks up the field key as bytes.
            - Decodes UTF-8 bytes to a string.
            - Optionally casts to float/int for numeric fields.
            """
            if field.encode("utf-8") in cells and cells[field.encode("utf-8")]:
                val = cells[field.encode("utf-8")][0].value.decode("utf-8")
                try:
                    return cast(val)
                except Exception:
                    return val
            return None

        # Extract the main wallet metadata fields
        wallet_uuid = get_val("wallet_uuid")
        name = get_val("name")
        starting_cash = get_val("starting_cash", float)
        cash = get_val("cash", float)
        total_market_value = get_val("total_market_value", float)
        time_of_last_update = get_val("time_of_last_update", int)
        created_timestamp = get_val("created_timestamp")

        holdings_raw = get_val("current_holdings")
        try:
            current_holdings = json.loads(holdings_raw) if holdings_raw else {}
        except json.JSONDecodeError:
            current_holdings = {}

        # if wallet_uuid missing, extract from the row key
        if not wallet_uuid:
            wallet_uuid = row.row_key.decode("utf-8").split("#WALLET#")[-1]

        return {
            "wallet_uuid": wallet_uuid,
            "name": name,
            "starting_cash": starting_cash,
            "cash": cash,
            "total_market_value": total_market_value,
            "time_of_last_update": time_of_last_update,
            "current_holdings": current_holdings,
            "created_timestamp": created_timestamp,
        }

    def list_wallets(self, user_sub: str) -> list[dict]:
        """
        List all wallets belonging to a user.

        Access pattern: prefix scan on USER#<user_sub>#WALLET#
        Returns a list of wallet metadata dictionaries, sorted by created_timestamp
        so the default wallet (created first) always appears first.
        """
        prefix = f"USER#{user_sub}#WALLET#".encode("utf-8")
        rs = row_set.RowSet()
        rs.add_row_range_from_keys(prefix, prefix + b"\xff")

        wallets = []

        # iterate through all rows whose keys match the user prefix
        for row in self.table.read_rows(row_set=rs):
            parsed = self._parse_wallet_row(row)
            wallets.append(parsed)

        # Sort by created_timestamp to ensure consistent ordering (oldest first)
        wallets.sort(key=lambda w: w.get("created_timestamp") or "")

        return wallets

    def get_wallet_by_uuid(self, wallet_uuid: str) -> dict | None:
        """
        Fetch a wallet and its owning user using the wallet lookup table.

        Lookup row key: WALLET#<wallet_uuid> → user_sub
        Wallet row key: USER#<user_sub>#WALLET#<wallet_uuid>
        Returns a merged dictionary of wallet data and user_sub, or None if not found.
        """
        lookup_key = f"WALLET#{wallet_uuid}".encode("utf-8")
        lookup_row = self.table.read_row(lookup_key)

        # If lookup row missing or malformed, wallet doesn’t exist
        if not lookup_row or "lookup_data" not in lookup_row.cells:
            return None

        # Extract user_sub from lookup_data column family
        user_sub_cells = lookup_row.cells["lookup_data"].get(b"user_sub", [])
        if not user_sub_cells:
            return None

        user_sub = user_sub_cells[0].value.decode("utf-8")

        wallet_key = f"USER#{user_sub}#WALLET#{wallet_uuid}".encode("utf-8")
        wallet_row = self.table.read_row(wallet_key)

        if not wallet_row or "wallet_data" not in wallet_row.cells:
            return None

        parsed_wallet = self._parse_wallet_row(wallet_row)
        parsed_wallet["user_sub"] = user_sub

        return parsed_wallet

    def list_positions(self, wallet_uuid: str) -> list[dict]:
        """
        List all open positions for a given wallet.

        Access pattern: prefix scan on WALLET#<wallet_uuid>#
        Fields: qty, avg_cost, time_of_last_update
        Returns a list of position dictionaries keyed by symbol.
        """
        # Create prefix for scanning: WALLET#<wallet_uuid>#
        prefix = f"WALLET#{wallet_uuid}#".encode("utf-8")
        rs = row_set.RowSet()
        rs.add_row_range_from_keys(prefix, prefix + b"\xff")

        positions = []

        # Iterate through all rows whose keys match the prefix
        for row in self.table.read_rows(row_set=rs):
            # Extract symbol from row key: WALLET#<wallet_uuid>#<SYM>
            row_key_str = row.row_key.decode("utf-8")
            parts = row_key_str.split("#")

            # Row key format: WALLET#<wallet_uuid>#<SYM>
            if len(parts) >= 3:
                symbol = parts[2]
            else:
                # Skip rows that don't match expected format
                continue

            # Parse position data from cells - check all column families
            def get_val(field: str, cast=str):
                """Helper to safely extract a field from any column family."""
                # Search through all column families for the field
                for family_name, family_cells in row.cells.items():
                    field_key = field.encode("utf-8")
                    if field_key in family_cells and family_cells[field_key]:
                        val = family_cells[field_key][0].value.decode("utf-8")
                        try:
                            return cast(val)
                        except Exception:
                            return val
                return None

            # Extract position fields
            qty = get_val("qty", float)
            avg_cost = get_val("avg_cost", float)
            time_of_last_update = get_val("time_of_last_update", int)

            # Only include positions with quantity > 0 (open positions)
            if qty is not None and qty > 0:
                position = {
                    "symbol": symbol,
                    "qty": qty,
                    "avg_cost": avg_cost,
                    "time_of_last_update": time_of_last_update,
                }
                positions.append(position)

        return positions

    def get_position(self, wallet_uuid: str, symbol: str) -> dict | None:
        """
        Fetch position data for a specific symbol in a wallet.

        Row key: WALLET#<wallet_uuid>#<SYM>
        Returns qty, avg_cost, and time_of_last_update, or None if not found.
        """
        # Construct row key for the specific wallet + symbol
        row_key = f"WALLET#{wallet_uuid}#{symbol}".encode("utf-8")
        row = self.table.read_row(row_key)

        if not row or not row.cells:
            return None

        # Parse position data from cells - check all column families
        def get_val(field: str, cast=str):
            """Helper to safely extract a field from any column family."""
            # Search through all column families for the field
            for family_name, family_cells in row.cells.items():
                field_key = field.encode("utf-8")
                if field_key in family_cells and family_cells[field_key]:
                    val = family_cells[field_key][0].value.decode("utf-8")
                    try:
                        return cast(val)
                    except Exception:
                        return val
            return None

        qty = get_val("qty", float)
        avg_cost = get_val("avg_cost", float)
        time_of_last_update = get_val("time_of_last_update", int)

        # Treat non-positive or missing qty as no open position
        if qty is None or qty <= 0:
            return None

        return {
            "symbol": symbol,
            "qty": qty,
            "avg_cost": avg_cost,
            "time_of_last_update": time_of_last_update,
        }

    def get_current_equity(self, wallet_uuid: str) -> dict | None:
        """
        Fetch equity data for a symbol in a wallet.

        Returns dollar amount
        """
        wallet = self.get_wallet_by_uuid(wallet_uuid)
        if not wallet:
            return None

        positions = self.list_positions(wallet_uuid)
        equity_holdings = {}

        for symbol, position in positions.items():
            current_price = self._get_most_recent_price(symbol)

            if current_price is not None:
                market_value = position * current_price
                equity_holdings[symbol] = (
                    market_value  # Store market value for each symbol
                )

        return equity_holdings

    def update_wallet_with_transaction(
        self, wallet_uuid: str, symbol: str, qty: float, new_price: float
    ):
        """
        Update the cash, and total_market_value, current_holdings, and time_of_last_update according
        to the new transaction.

        Returns the new current holding dictionary
        """

        # Fetch wallet data
        wallet = self.get_wallet_by_uuid(wallet_uuid)
        if wallet is None:
            raise ValueError(f"Wallet {wallet_uuid} not found.")

        # Parse current holdings
        current_holdings = wallet["current_holdings"]

        # Update holdings for the transaction
        if symbol in current_holdings:
            old_holding = current_holdings[symbol]
            old_qty = old_holding["qty"]
            old_price = old_holding["price"]
            new_qty = old_qty + qty
        else:
            old_qty = 0.0
            old_price = 0.0
            new_qty = qty

        if new_qty <= 0:
            if symbol in current_holdings:
                del current_holdings[symbol]
        else:
            current_holdings[symbol] = {"qty": new_qty, "price": new_price}

        # Update cash and total_market_value
        cash = wallet["cash"]
        total_market_value = wallet["total_market_value"]

        # Assume transaction is a buy (qty > 0) or sell (qty < 0)
        transaction_value = qty * new_price
        cash -= transaction_value

        # Incremental update total_market_value
        # Change in market value = new_qty * new_price - old_qty * old_price
        total_market_value += (new_qty * new_price) - (old_qty * old_price)

        # Update time_of_last_update
        time_of_last_update = int(datetime.now(timezone.utc).timestamp())

        # Persist updates to Bigtable
        wallet_row_key = f"USER#{wallet['user_sub']}#WALLET#{wallet_uuid}".encode(
            "utf-8"
        )
        wallet_row = self.table.direct_row(wallet_row_key)
        wallet_row.set_cell(
            "wallet_data",
            "current_holdings",
            json.dumps(current_holdings).encode("utf-8"),
        )
        wallet_row.set_cell("wallet_data", "cash", str(cash).encode("utf-8"))
        wallet_row.set_cell(
            "wallet_data", "total_market_value", str(total_market_value).encode("utf-8")
        )
        wallet_row.set_cell(
            "wallet_data",
            "time_of_last_update",
            str(time_of_last_update).encode("utf-8"),
        )
        wallet_row.commit()

        return cash, total_market_value, current_holdings

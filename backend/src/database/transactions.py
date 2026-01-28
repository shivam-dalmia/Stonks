import uuid
import time

from .wallets import WalletsTable

from google.cloud.bigtable.row_set import RowSet


class TransactionsTable:
    def __init__(self, db_instance):
        """
        transactions	TRANSACTION#<wallet_uuid>#<rev_ts>#<event_uuid>
            symbol, qty, price, cash_copy, total_market_value_copy, current_holdings_copy
        """
        # Get the table object
        self.db_instance = db_instance
        self.table = db_instance.table("transactions")

        # Check if the table exists
        if not self.table.exists():
            print("Creating table 'transactions'...")

            # Define the column family
            column_families = {
                "transaction_data": None,  # Default column family options are fine here
            }

            # Create the table with the defined column families
            self.table.create(column_families=column_families)
            print("Table 'transactions' created successfully.")

    def add_transaction(
        self,
        wallet_uuid: str,
        symbol: str,
        qty: float,
        price: float,
        wallets_table: WalletsTable,
    ) -> None:
        """
        Append a new transaction record for a wallet.

        Row key: TRANSACTION#<wallet_uuid>#<rev_ts>#<event_uuid>
        Fields: symbol, qty, price, cash_copy, total_market_value_copy, current_holdings_copy
        Access pattern: append-only writes, reverse-time ordering for recent scans.
        NOTE: Negative qty means sell
        """
        # Generate reverse timestamp for recent-first ordering
        rev_ts = int(1e10 - time.time())
        event_uuid = str(uuid.uuid4())
        row_key = f"TRANSACTION#{wallet_uuid}#{rev_ts}#{event_uuid}"

        # Update wallet's current holdings according to this transaction
        cash_copy, total_market_value_copy, current_holdings_copy = (
            wallets_table.update_wallet_with_transaction(
                wallet_uuid, symbol, qty, price
            )
        )

        transaction_data = {
            "symbol": symbol,
            "qty": qty,
            "price": price,
            "cash_copy": cash_copy,
            "total_market_value_copy": total_market_value_copy,
            "current_holdings_copy": current_holdings_copy,
        }
        # Bigtable python client does not have .put; use direct_row and set_cell
        row = self.table.direct_row(row_key.encode("utf-8"))
        for k, v in transaction_data.items():
            row.set_cell("transaction_data", k, str(v).encode("utf-8"))
        row.commit()

    def list_recent_transactions(
        self, wallet_uuid: str, limit: int = None
    ) -> list[dict]:
        """
        List the most recent transactions for a wallet.

        Access pattern: prefix scan on TRANSACTION#<wallet_uuid># (reverse timestamp order)
        Reverse timestamp order is preserved because <rev_ts> is part of the row key.
        """
        prefix = f"TRANSACTION#{wallet_uuid}#"

        # Build RowSet for prefix scan
        row_set = RowSet()
        row_set.add_row_range_with_prefix(prefix)

        results = []

        # Bigtable iterator over PartialRowData objects
        rows = self.table.read_rows(row_set=row_set)

        for row in rows:
            row_key = row.row_key.decode("utf-8")

            # Extract reverse timestamp from row key
            parts = row_key.split("#")
            rev_ts = int(parts[2])
            ts = int(1e10 - rev_ts)

            # Extract transaction_data from column family "transaction"
            # Adjust family / qualifier names to match your schema
            tx_data = {}
            family = "transaction_data"

            if family in row.cells:
                for col_name, cells in row.cells[family].items():
                    qualifier = col_name.decode("utf-8")
                    value_bytes = cells[0].value

                    # If your transaction_data is stored as JSON-encoded bytes:
                    # value = json.loads(value_bytes.decode("utf-8"))
                    # else:
                    value = value_bytes.decode("utf-8")

                    tx_data[qualifier] = value

            # Add metadata
            tx_data["timestamp"] = ts
            tx_data["row_key"] = row_key

            results.append(tx_data)

            if limit is not None and len(results) >= limit:
                break

        return results

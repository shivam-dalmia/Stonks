import uuid
import time
from typing import List, Dict


from google.cloud.bigtable.row_set import RowSet

from .wallets import WalletsTable
from .transactions import TransactionsTable


class LimitsTable:
    def __init__(self, db_instance):
        """
        limits   LIMIT#<wallet_uuid>#<rev_ts>#<limit_uuid>
            wallet_uuid, symbol, side, qty, limit_price, status, created_ts

        Notes:
            - side is "buy" or "sell"
            - status is "active", "filled", or "cancelled"
        """
        self.db_instance = db_instance
        self.table = db_instance.table("limits")

        # Create table if it doesn't exist
        if not self.table.exists():
            print("Creating table 'limits'...")

            column_families = {
                "limit_data": None,  # All limit order fields live here
            }

            self.table.create(column_families=column_families)
            print("Table 'limits' created successfully.")

    @staticmethod
    def _reverse_timestamp(ts: int) -> int:
        """Mirror the reverse-timestamp trick used in transactions."""
        return int(1e10 - ts)

    def _parse_limit_row(self, row) -> Dict:
        """
        Convert a Bigtable limit row into a clean Python dict.
        """
        cells = row.cells.get("limit_data", {})

        def get_val(field: str, cast=str, default=None):
            key = field.encode("utf-8")
            if key in cells and cells[key]:
                raw = cells[key][0].value.decode("utf-8")
                try:
                    return cast(raw)
                except Exception:
                    return raw
            return default

        row_key = row.row_key.decode("utf-8")
        parts = row_key.split("#")
        # LIMIT#<wallet_uuid>#<rev_ts>#<limit_uuid>
        wallet_uuid = parts[1] if len(parts) > 1 else None
        rev_ts = int(parts[2]) if len(parts) > 2 else 0
        created_ts = int(1e10 - rev_ts)

        return {
            "row_key": row_key,
            "wallet_uuid": wallet_uuid,
            "limit_uuid": parts[3] if len(parts) > 3 else None,
            "symbol": get_val("symbol", str),
            "side": get_val("side", str),
            "qty": get_val("qty", float),
            "limit_price": get_val("limit_price", float),
            "status": get_val("status", str, default="active"),
            "created_ts": created_ts,
        }

    def add_limit_order(
        self,
        wallet_uuid: str,
        symbol: str,
        side: str,
        qty: float,
        limit_price: float,
    ) -> str:
        """
        Create a new limit order.

        Row key: LIMIT#<wallet_uuid>#<rev_ts>#<limit_uuid>
        """
        now_ts = int(time.time())
        rev_ts = self._reverse_timestamp(now_ts)
        limit_uuid = str(uuid.uuid4())
        row_key_str = f"LIMIT#{wallet_uuid}#{rev_ts}#{limit_uuid}"
        row_key = row_key_str.encode("utf-8")

        row = self.table.direct_row(row_key)

        row.set_cell("limit_data", "wallet_uuid", wallet_uuid.encode("utf-8"))
        row.set_cell("limit_data", "limit_uuid", limit_uuid.encode("utf-8"))
        row.set_cell("limit_data", "symbol", symbol.encode("utf-8"))
        row.set_cell("limit_data", "side", side.encode("utf-8"))  # "buy" or "sell"
        row.set_cell("limit_data", "qty", str(qty).encode("utf-8"))
        row.set_cell("limit_data", "limit_price", str(limit_price).encode("utf-8"))
        row.set_cell("limit_data", "status", "active".encode("utf-8"))
        row.set_cell("limit_data", "created_ts", str(now_ts).encode("utf-8"))

        row.commit()

        return row_key_str

    def list_active_limits_for_wallet(
        self,
        wallet_uuid: str,
    ) -> List[Dict]:
        """
        Return all *active* limit orders for a given wallet.
        """
        prefix = f"LIMIT#{wallet_uuid}#"

        row_set = RowSet()
        row_set.add_row_range_with_prefix(prefix)

        rows_iter = self.table.read_rows(row_set=row_set)
        results: List[Dict] = []

        for row in rows_iter:
            parsed = self._parse_limit_row(row)
            if parsed.get("status") == "active":
                results.append(parsed)

        return results

    def list_all_active_limits(self) -> List[Dict]:
        """
        Return all active limit orders across all wallets.

        Used by the limit order job.
        """
        prefix = "LIMIT#"

        row_set = RowSet()
        row_set.add_row_range_with_prefix(prefix)

        rows_iter = self.table.read_rows(row_set=row_set)
        results: List[Dict] = []

        for row in rows_iter:
            parsed = self._parse_limit_row(row)
            if parsed.get("status") == "active":
                results.append(parsed)

        return results

    def cancel_limit_order(self, row_key: str) -> None:
        """
        Mark a limit as cancelled OR delete it entirely.

        For now, we’ll hard-delete to keep it simple.
        """
        row = self.table.direct_row(row_key.encode("utf-8"))
        row.delete()
        row.commit()

 # helper to be called by the scheduled limit-order job

    def fulfill_limit_order(
        self,
        row_key: str,
        fill_price: float,
        wallets_table: WalletsTable,
        transactions_table: TransactionsTable,
    ) -> None:
        """
        Convert a filled limit into a normal transaction and remove the limit row.
         Notes:
        - This function does not check whether the limit condition is met
        - The function only performs the conversion from "limit" → "executed trade".

        """
        row = self.table.read_row(row_key.encode("utf-8"))
        if row is None:
            return

        limit = self._parse_limit_row(row)

        wallet_uuid = limit["wallet_uuid"]
        symbol = limit["symbol"]
        side = limit["side"]
        qty = float(limit["qty"])

        # negative qty means sell
        signed_qty = qty if side == "buy" else -qty
        
        #Write a normal transaction
        transactions_table.add_transaction(
            wallet_uuid=wallet_uuid,
            symbol=symbol,
            qty=signed_qty,
            price=fill_price,
            wallets_table=wallets_table,
        )

        # Remove limit row (treated as filled)
        del_row = self.table.direct_row(row_key.encode("utf-8"))
        del_row.delete()
        del_row.commit()

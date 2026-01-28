import logging
from google.cloud.bigtable.row_filters import FamilyNameRegexFilter
from typing import List, Dict, Optional
from enum import Enum

logger = logging.getLogger(__name__)


class Granularity(str, Enum):
    MINUTE = "minute"
    HOUR = "hour"
    DAY = "day"


class BarsTable:
    def __init__(self, db_instance):
        """
        SCHEMA:
        minute_bars <symbol>#<reverse_timestamp>
        o, h, l, c, v
        hour_bars <symbol>#<reverse_timestamp>
        o, h, l, c, v
        day_bars <symbol>#<reverse_timestamp>
        o, h, l, c, v

        NOTE: Timestamp represents the bar close time (end of period).
        """
        self.minute_table = db_instance.table("minute_bars")
        self.hour_table = db_instance.table("hour_bars")
        self.day_table = db_instance.table("day_bars")

        self.ensure_tables_exist()

    def ensure_tables_exist(self):
        tables = [
            ("minute_bars", self.minute_table),
            ("hour_bars", self.hour_table),
            ("day_bars", self.day_table),
        ]

        for name, table in tables:
            if not table.exists():
                logger.info(f"Creating table '{name}'...")
                column_families = {"ohlcv": None}
                table.create(column_families=column_families)
                logger.info(f"Table '{name}' created successfully.")

    def get_table(self, granularity: Granularity):
        if granularity == Granularity.MINUTE:
            return self.minute_table
        elif granularity == Granularity.HOUR:
            return self.hour_table
        elif granularity == Granularity.DAY:
            return self.day_table
        else:
            raise ValueError(f"Invalid granularity: {granularity}")

    @staticmethod
    def reverse_timestamp(timestamp: int) -> int:
        return 9999999999 - timestamp

    def upsert_bar(
        self,
        symbol: str,
        granularity: Granularity,
        timestamp: int,
        open_price: float,
        high: float,
        low: float,
        close: float,
        volume: int,
    ) -> None:
        """
        Write a single bar to the appropriate table.

        timestamp is the bar close time (end of period).
        """
        table = self.get_table(granularity)
        rev_ts = self.reverse_timestamp(timestamp)
        row_key = f"{symbol}#{rev_ts:010d}".encode("utf-8")
        row = table.direct_row(row_key)

        row.set_cell("ohlcv", "o", str(open_price).encode("utf-8"))
        row.set_cell("ohlcv", "h", str(high).encode("utf-8"))
        row.set_cell("ohlcv", "l", str(low).encode("utf-8"))
        row.set_cell("ohlcv", "c", str(close).encode("utf-8"))
        row.set_cell("ohlcv", "v", str(volume).encode("utf-8"))

        row.commit()

    def upsert_bars_batch(
        self, symbol: str, granularity: Granularity, bars: List[Dict]
    ) -> None:
        """
        Write multiple bars

        timestamp is the bar close time (end of period).
        """
        if not bars:
            return

        table = self.get_table(granularity)
        rows = []

        for bar in bars:
            rev_ts = self.reverse_timestamp(bar["timestamp"])
            row_key = f"{symbol}#{rev_ts:010d}".encode("utf-8")
            row = table.direct_row(row_key)

            row.set_cell("ohlcv", "o", str(bar["open"]).encode("utf-8"))
            row.set_cell("ohlcv", "h", str(bar["high"]).encode("utf-8"))
            row.set_cell("ohlcv", "l", str(bar["low"]).encode("utf-8"))
            row.set_cell("ohlcv", "c", str(bar["close"]).encode("utf-8"))
            row.set_cell("ohlcv", "v", str(bar["volume"]).encode("utf-8"))

            rows.append(row)

        response = table.mutate_rows(rows)

        for i, status in enumerate(response):
            if status.code != 0:
                logger.error(f"Failed to write bar at index {i}: {status.message}")

    def get_bars(
        self,
        symbol: str,
        granularity: Granularity,
        start_timestamp: Optional[int] = None,
        end_timestamp: Optional[int] = None,
        limit: Optional[int] = None,
    ) -> List[Dict]:
        """
        Retrieve bars for a symbol within a time range.

        Access pattern: prefix scan on <symbol># with reverse timestamp ordering.
        Returns bars in chronological order (oldest to newest).
        Timestamps are bar close times (end of period).
        """
        table = self.get_table(granularity)

        if end_timestamp is not None:
            rev_end = self.reverse_timestamp(end_timestamp)
            start_key = f"{symbol}#{rev_end:010d}".encode("utf-8")
        else:
            start_key = f"{symbol}#".encode("utf-8")

        if start_timestamp is not None:
            rev_start = self.reverse_timestamp(start_timestamp)
            end_key = f"{symbol}#{rev_start:010d}".encode("utf-8") + b"\xff"
        else:
            end_key = f"{symbol}#".encode("utf-8") + b"\xff"

        row_filter = FamilyNameRegexFilter("ohlcv")

        rows = table.read_rows(
            start_key=start_key, end_key=end_key, filter_=row_filter, limit=limit
        )

        bars = []
        for row in rows:
            bar_data = {}

            row_key_str = row.row_key.decode("utf-8")
            parts = row_key_str.split("#")
            if len(parts) >= 2:
                rev_ts = int(parts[1])
                bar_data["timestamp"] = self.reverse_timestamp(rev_ts)

            if "ohlcv" in row.cells:
                field_mapping = {
                    "o": "open",
                    "h": "high",
                    "l": "low",
                    "c": "close",
                    "v": "volume",
                }
                for column_qualifier, cells in row.cells["ohlcv"].items():
                    short_key = column_qualifier.decode("utf-8")
                    value = cells[0].value.decode("utf-8")

                    full_key = field_mapping.get(short_key, short_key)
                    if full_key == "volume":
                        bar_data[full_key] = int(value)
                    else:
                        bar_data[full_key] = float(value)

            bars.append(bar_data)

        bars.reverse()
        return bars

    def is_empty(self, symbol: str, granularity: Granularity) -> bool:
        table = self.get_table(granularity)
        prefix = f"{symbol}#".encode("utf-8")

        rows = table.read_rows(start_key=prefix, end_key=prefix + b"\xff", limit=1)

        for _ in rows:
            return False

        return True

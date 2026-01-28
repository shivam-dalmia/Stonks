"""
This file defines a data cache datastructure for storing OHLCV data.
"""

import logging
from collections import deque, defaultdict
from typing import Dict
from dataclasses import dataclass
from bisect import bisect_left, bisect_right
from operator import attrgetter
from datetime import datetime, timedelta
import pytz

logger = logging.getLogger(__name__)


@dataclass
class OHLCVEntry:
    """Represents a single bar's worth of OHLCV data."""

    timestamp: int  # Unix epoch timestamp (int)
    open: float
    high: float
    low: float
    close: float
    volume: int


# Type Aliases
SymbolData = deque[OHLCVEntry]
CacheStore = Dict[str, SymbolData]


class DataCache:
    """
    Class for managing the in-memory cache of OHLCV data.
    Time granularity agnostic (e.g., minute, hour, day).

    Structure: **map (symbol: str) -> sorted array (List[OHLCVEntry])**.
    Range queries use `bisect` with `attrgetter` for $O(\log N + K)$ complexity.
    """

    def __init__(self):
        self._cache: CacheStore = {}
        self._get_timestamp = attrgetter("timestamp")

    def setup_data_cache(self, symbol: str, data: SymbolData = None):
        """
        Sets up or completely overwrites the data cache for a given symbol.
        """
        if data is None:
            data = []

        self._cache[symbol] = data
        logger.info(
            f"Data cache set up/overwritten for symbol: {symbol} with {len(data)} bar entries."
        )

    def read_latest_data_cache(self, symbol: str) -> OHLCVEntry:
        """
        Reads the latest OHLCV data from the data cache for a symbol.
        """
        if symbol not in self._cache or not self._cache[symbol]:
            return None
        return self._cache[symbol][-1]

    def read_data_cache(self, symbol: str) -> SymbolData:
        """
        Reads the full OHLCV data from the data cache for a symbol.
        """
        return self._cache.get(symbol, [])

    def write_to_data_cache(self, symbol: str, new_data: SymbolData):
        """
        Appends new OHLCV data to the existing data cache for a symbol.
        No merging or overwriting; simply appends all new_data entries.
        """
        if not new_data:
            return

        if symbol not in self._cache:
            self.setup_data_cache(symbol, new_data)
            return

        current_data = self._cache[symbol]
        current_data.extend(new_data)
        logger.info(f"Appended {len(new_data)} bar entries to {symbol}'s cache.")

    def get_range(self, symbol: str, start_time: int, end_time: int) -> SymbolData:
        """
        Efficiently finds OHLCV entries for a symbol between start_time and end_time (inclusive)
        using binary search. Returns a sorted list of matching OHLCVEntry objects.

        Parameters:
            symbol (str): Stock or asset symbol.
            start_time (int): Start timestamp (inclusive).
            end_time (int): End timestamp (inclusive).

        Returns:
            List[OHLCVEntry]: Sorted entries within the specified time range.

        Complexity: O(log N) for index finding plus O(K) for slicing, where K is the result size.
        No auxiliary indexing lists are built.
        """
        data = self._cache.get(symbol, [])
        if not data:
            return []

        # bisect_left finds the index of the first element >= start_time
        start_index = bisect_left(data, start_time, key=self._get_timestamp)

        # bisect_right finds the index of the first element > end_time
        end_index = bisect_right(data, end_time, key=self._get_timestamp)

        # The slice operation is O(K) where K is the size of the result.
        return data[start_index:end_index]

    def clear_cache(self):
        """
        Clears the cache for all symbols.
        """
        self._cache = {}

    def consolidate_to_hours(self, symbol: str):

        cache_data = self.read_data_cache(symbol)

        if not cache_data:
            return []

        ET_TZ = pytz.timezone("US/Eastern")
        buckets = defaultdict(list)

        for entry in cache_data:
            dt_et = datetime.fromtimestamp(entry.timestamp, tz=pytz.UTC).astimezone(
                ET_TZ
            )
            bucket_start_et = dt_et.replace(minute=0, second=0, microsecond=0)
            buckets[bucket_start_et].append(entry)

        hour_bars = []
        for bucket_start_et in sorted(buckets.keys()):
            bars = sorted(buckets[bucket_start_et], key=lambda x: x.timestamp)
            if not bars:
                continue

            bucket_close_et = bucket_start_et + timedelta(hours=1)
            close_ts = int(bucket_close_et.astimezone(pytz.UTC).timestamp())

            hour_bars.append(
                {
                    "timestamp": close_ts,
                    "open": bars[0].open,
                    "high": max(x.high for x in bars),
                    "low": min(x.low for x in bars),
                    "close": bars[-1].close,
                    "volume": sum(x.volume for x in bars),
                }
            )

        return hour_bars

    def consolidate_to_day(self, symbol: str):
        cache_data = self.read_data_cache(symbol)

        if not cache_data:
            return None

        bars = sorted(cache_data, key=lambda x: x.timestamp)
        now_utc = datetime.now(pytz.UTC)

        return {
            "timestamp": int(now_utc.timestamp()),
            "open": bars[0].open,
            "high": max(x.high for x in bars),
            "low": min(x.low for x in bars),
            "close": bars[-1].close,
            "volume": sum(x.volume for x in bars),
        }

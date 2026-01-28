import logging
from datetime import datetime, timedelta
import pytz
from alpaca.data.timeframe import TimeFrame
from alpaca.trading.requests import GetCalendarRequest
from ..database import stonks_database
from ..database.bars import Granularity
from ..stock_config import get_tracked_symbols
from ..cache.data_cache import OHLCVEntry
from .utils.bars_converter import convert_alpaca_bars_to_db_format

logger = logging.getLogger(__name__)

ET_TZ = pytz.timezone("US/Eastern")


def bootstrap_bars(alpaca_client, day_cache=None, reference_et=None):
    """
    Bootstrap and seed the bars database with historical data on startup.
    Get all bars up until now (or reference_et for testing)

    Simple lookback of 380, 90, and 2 days for day, hour, and minute bars.
    (Picked these numbers for a bit of buffer for FE API calls)

    """
    if not alpaca_client:
        logger.error("Alpaca client not initialized, cannot bootstrap bars")
        return False

    try:
        # Optional ref et for testing, or set to current time
        if reference_et:
            now_et = reference_et
        else:
            now_et = datetime.now(ET_TZ)

        reference_date = now_et.date()

        # Use trading client for aligning day bars to real trading days (specifically handles half trading days)
        trading_client = alpaca_client.trading_client
        request = GetCalendarRequest(
            start=reference_date - timedelta(days=390), end=reference_date
        )
        calendar = trading_client.get_calendar(request)

        if not calendar:
            logger.error("No trading calendar available")
            return False

        # Create mapping for day bars pass to helper
        date_to_close = {td.date: ET_TZ.localize(td.close) for td in calendar}

        start_day_et = now_et - timedelta(days=380)
        start_hour_et = now_et - timedelta(days=90)
        start_minute_et = now_et - timedelta(days=2)

        symbols = get_tracked_symbols()
        logger.info(
            f"Bootstrapping bars for {len(symbols)} symbols "
            f"(calendar days back: day=380, hour=90, minute=2)"
        )

        # Check again in case race condition
        if reference_et:
            now_et = reference_et
        else:
            now_et = datetime.now(ET_TZ)

        # Getting day, hour, and minute bars and aligning with close timestamp
        day_bars_by_symbol = alpaca_client.get_historical_bars(
            symbols=symbols, start=start_day_et, end=now_et, timeframe=TimeFrame.Day
        )

        day_rows_by_symbol = convert_alpaca_bars_to_db_format(
            day_bars_by_symbol, date_to_close_mapping=date_to_close
        )
        total_day = 0
        for symbol, rows in day_rows_by_symbol.items():
            stonks_database.bars_table.upsert_bars_batch(symbol, Granularity.DAY, rows)
            total_day += len(rows)

        hour_bars_by_symbol = alpaca_client.get_historical_bars(
            symbols=symbols, start=start_hour_et, end=now_et, timeframe=TimeFrame.Hour
        )
        hour_rows_by_symbol = convert_alpaca_bars_to_db_format(
            hour_bars_by_symbol, 3600
        )
        total_hour = 0
        for symbol, rows in hour_rows_by_symbol.items():
            stonks_database.bars_table.upsert_bars_batch(symbol, Granularity.HOUR, rows)
            total_hour += len(rows)

        minute_bars_by_symbol = alpaca_client.get_historical_bars(
            symbols=symbols,
            start=start_minute_et,
            end=now_et,
            timeframe=TimeFrame.Minute,
        )
        minute_rows_by_symbol = convert_alpaca_bars_to_db_format(
            minute_bars_by_symbol, 60
        )
        total_minute = 0
        last_minute_bar = None

        # Get timestamps for filling cache in case server starts mid-session
        today_start_et = now_et.replace(hour=0, minute=0, second=0, microsecond=0)
        today_start_ts = int(today_start_et.timestamp())

        for symbol, rows in minute_rows_by_symbol.items():
            stonks_database.bars_table.upsert_bars_batch(
                symbol, Granularity.MINUTE, rows
            )
            total_minute += len(rows)

            # Overwrite day cache for the edge case of server starting mid-trading session.
            if day_cache and rows:
                today_bars = [r for r in rows if r["timestamp"] >= today_start_ts]
                if today_bars:
                    cache_entries = [
                        OHLCVEntry(
                            timestamp=r["timestamp"],
                            open=r["open"],
                            high=r["high"],
                            low=r["low"],
                            close=r["close"],
                            volume=r["volume"],
                        )
                        for r in today_bars
                    ]
                    day_cache.setup_data_cache(symbol, cache_entries)

            if rows:
                most_recent = max(rows, key=lambda x: x["timestamp"])
                if (
                    not last_minute_bar
                    or most_recent["timestamp"] > last_minute_bar["timestamp"]
                ):
                    last_minute_bar = {
                        "symbol": symbol,
                        "timestamp": most_recent["timestamp"],
                        "open": most_recent["open"],
                        "high": most_recent["high"],
                        "low": most_recent["low"],
                        "close": most_recent["close"],
                        "volume": most_recent["volume"],
                    }

        logger.info(
            f"Bootstrap complete: day={total_day}, hour={total_hour}, minute={total_minute}"
        )

        if last_minute_bar:
            dt = datetime.fromtimestamp(last_minute_bar["timestamp"], tz=ET_TZ)
            logger.info(
                f"Most recent minute bar: {last_minute_bar['symbol']} at {dt.strftime('%Y-%m-%d %H:%M:%S ET')}"
            )
        return True

    except Exception as e:
        logger.error(f"Error during bootstrap: {e}", exc_info=True)
        return False

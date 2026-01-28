import logging
from datetime import datetime, timedelta
import pytz
from alpaca.data.timeframe import TimeFrame
from ..database import stonks_database
from ..database.bars import Granularity
from ..stock_config import get_tracked_symbols
from .utils.bars_converter import convert_alpaca_bars_to_db_format
from collections import defaultdict

logger = logging.getLogger(__name__)

ET_TZ = pytz.timezone("US/Eastern")
UTC_TZ = pytz.UTC


def aggregate_minutes_to_hours(minute_bars, session_open_et, session_close_et):
    buckets = defaultdict(list)

    for b in minute_bars:
        dt_et = b.timestamp.astimezone(ET_TZ)
        if not (session_open_et <= dt_et < session_close_et):
            continue
        bucket_start_et = dt_et.replace(minute=0, second=0, microsecond=0)
        buckets[bucket_start_et].append(b)

    hour_rows = []
    for bucket_start_et in sorted(buckets.keys()):
        bars = sorted(buckets[bucket_start_et], key=lambda x: x.timestamp)
        if not bars:
            continue

        opening_price = float(bars[0].open)
        highest_price = max(float(x.high) for x in bars)
        lowest_price = min(float(x.low) for x in bars)
        closing_price = float(bars[-1].close)
        volume = sum(int(x.volume) for x in bars)

        bucket_close_et = bucket_start_et + timedelta(hours=1)
        close_ts = int(bucket_close_et.astimezone(UTC_TZ).timestamp())

        hour_rows.append(
            {
                "timestamp": close_ts,
                "open": opening_price,
                "high": highest_price,
                "low": lowest_price,
                "close": closing_price,
                "volume": volume,
            }
        )

    return hour_rows


def aggregate_minutes_to_day(minute_bars, session_open_et, session_close_et):
    in_session = [
        b
        for b in minute_bars
        if session_open_et <= b.timestamp.astimezone(ET_TZ) < session_close_et
    ]
    if not in_session:
        return None

    in_session.sort(key=lambda x: x.timestamp)

    opening_price = float(in_session[0].open)
    highest_price = max(float(x.high) for x in in_session)
    lowest_price = min(float(x.low) for x in in_session)
    closing_price = float(in_session[-1].close)
    volume = sum(int(x.volume) for x in in_session)

    day_close_ts = int(session_close_et.astimezone(UTC_TZ).timestamp())
    return {
        "timestamp": day_close_ts,
        "open": opening_price,
        "high": highest_price,
        "low": lowest_price,
        "close": closing_price,
        "volume": volume,
    }


def backfill_daily_bars(alpaca_client, day_cache=None, reference_et=None):
    """
    Backfill daily bars for the most recent closed trading session.

    Get the recent trading session, get all bars for that session, upsert, then aggregate into hours and days to upsert.
    Clears the day_cache after successful backfill to prevent duplicate data.
    """
    if not alpaca_client:
        logger.error("Alpaca client not initialized, skipping daily backfill")
        return False

    try:
        session = alpaca_client.get_last_trading_session(reference_et=reference_et)
        session_open_et = session["open"]
        session_close_et = session["close"]

        # Optional ref time or current
        if reference_et:
            today_et = reference_et.date()
        else:
            today_et = datetime.now(ET_TZ).date()

        if session["date"] != today_et:
            logger.info(
                f"No trading session today ({today_et}) — skipping daily backfill."
            )
            return False

        symbols = get_tracked_symbols()
        logger.info(
            f"Backfill for {session['date']} "
            f"open={session_open_et.isoformat()} close={session_close_et.isoformat()} "
            f"symbols={len(symbols)}"
        )

        minute_bars_by_symbol = alpaca_client.get_historical_bars(
            symbols=symbols,
            start=session_open_et,
            end=session_close_et,
            timeframe=TimeFrame.Minute,
        )

        total_minute = 0
        total_hour = 0
        total_day = 0

        for symbol, bars_list in minute_bars_by_symbol.items():
            logger.info(f"Processing {len(bars_list)} minute bars for {symbol}")

            # Filter to only in-session bars
            in_session_bars = {
                symbol: [
                    bar
                    for bar in bars_list
                    if session_open_et
                    <= bar.timestamp.astimezone(ET_TZ)
                    <= session_close_et
                ]
            }

            minute_rows_by_symbol = convert_alpaca_bars_to_db_format(
                in_session_bars, 60
            )
            for sym, rows in minute_rows_by_symbol.items():
                stonks_database.bars_table.upsert_bars_batch(
                    sym, Granularity.MINUTE, rows
                )
                total_minute += len(rows)

            hour_rows = aggregate_minutes_to_hours(
                bars_list, session_open_et, session_close_et
            )
            if hour_rows:
                stonks_database.bars_table.upsert_bars_batch(
                    symbol, Granularity.HOUR, hour_rows
                )
                total_hour += len(hour_rows)

            day_row = aggregate_minutes_to_day(
                bars_list, session_open_et, session_close_et
            )
            if day_row:
                stonks_database.bars_table.upsert_bars_batch(
                    symbol, Granularity.DAY, [day_row]
                )
                total_day += 1

        logger.info(
            f"Upserted minute={total_minute}, hour={total_hour}, day={total_day}."
        )

        if day_cache:
            day_cache.clear_cache()
            logger.info("Cleared day cache after successful backfill.")

        logger.info("Daily backfill completed successfully.")
        return True

    except Exception as e:
        logger.error(f"Error during daily backfill: {e}")
        return False

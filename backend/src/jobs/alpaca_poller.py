"""
This file should query Alpaca every minute for OHLCV for the 30 symbols of interest and update the caches.
"""

import time
import logging
from ..cache.data_cache import DataCache, OHLCVEntry
from ..StockClient.stockclient import StockClient

logger = logging.getLogger(__name__)


def update_ohlcv_cache(
    symbols: list[str], alpaca_api_client: StockClient, day_cache: DataCache
) -> bool:
    """
    Poll Alpaca for latest minute bars and update cache.

    Registered to run, but logic only executes if during market hours.
    """

    if not alpaca_api_client:
        logger.warning("Alpaca client not initialized, skipping poll")
        return False

    try:
        latest_bars = alpaca_api_client.get_latest_bars(symbols)

        cur_time = get_cur_minute(day_cache, symbols[0])

        logger.info(f"Current time = {cur_time}")

        bar_count = 0
        for symbol, bar in latest_bars.items():
            if bar:
                logger.info(
                    f"{symbol}: O={bar.open:.2f} H={bar.high:.2f} "
                    f"L={bar.low:.2f} C={bar.close:.2f} V={bar.volume}"
                )
                bar_count += 1

                day_cache.write_to_data_cache(
                    symbol,
                    [
                        OHLCVEntry(
                            timestamp=cur_time,
                            open=bar.open,
                            high=bar.high,
                            low=bar.low,
                            close=bar.close,
                            volume=bar.volume,
                        )
                    ],
                )

        logger.info(f"Fetched latest bars for {bar_count}/{len(symbols)} symbols")
        return True

    except Exception as e:
        logger.error(f"Error fetching bars from Alpaca: {e}")
        return False


def get_cur_minute(day_cache: DataCache, symbol: str) -> int:
    last_entries = day_cache.read_data_cache(symbol)
    if not last_entries:
        return int(int(time.time()) // 60 * 60)
    return last_entries[-1].timestamp + 60

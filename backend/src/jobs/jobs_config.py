"""
Central configuration for all scheduled jobs.

Add new jobs by calling the appropriate scheduler methods.
"""

import logging
from .scheduler import JobScheduler
from .alpaca_poller import update_ohlcv_cache
from .daily_backfill import backfill_daily_bars

logger = logging.getLogger(__name__)


def register_all_jobs(scheduler: JobScheduler, dependencies: dict):

    day_cache = dependencies.get("day_cache")
    alpaca_client = dependencies.get("alpaca_client")
    symbols = dependencies.get("symbols", [])

    if not symbols:
        logger.warning("No symbols provided at job scheduling")

    logger.info(f"Registering jobs for {len(symbols)} symbols")

    """
    REGISTER JOBS BELOW
    Cron format: 
        minute hour day month day_of_week
    """

    # Poll Alpaca for latest bars every minute during market hours
    scheduler.add_cron_job(
        func=update_ohlcv_cache,
        cron_expression="* * * * *",
        job_id="alpaca_minute_poll",
        only_market_hours=True,
        kwargs={
            "symbols": symbols,
            "alpaca_api_client": alpaca_client,
            "day_cache": day_cache,
        },
    )

    # Daily backfill job at 7 PM EST (19:00) on weekdays
    scheduler.add_cron_job(
        func=backfill_daily_bars,
        cron_expression="0 19 * * 1-5",
        job_id="daily_backfill",
        kwargs={"alpaca_client": alpaca_client, "day_cache": day_cache},
    )

    # Daily cache clear job at 7 PM EST (19:00) on weekdays
    scheduler.add_cron_job(
        func=day_cache.clear_cache,
        cron_expression="0 19 * * 1-5",
        job_id="daily_cache_clear",
        kwargs={},
    )

    logger.info("All jobs registered successfully")

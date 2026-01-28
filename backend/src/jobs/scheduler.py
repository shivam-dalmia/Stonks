"""
Job scheduler for running background tasks.
"""

from typing import Callable
from datetime import datetime
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger
import logging
import pytz

logger = logging.getLogger(__name__)


class JobScheduler:

    def __init__(self):
        self.scheduler = AsyncIOScheduler()
        self.jobs = []

    def add_interval_job(
        self,
        func: Callable,
        interval_seconds: int,
        job_id: str,
        only_market_hours: bool = False,
        args: tuple = (),
        kwargs: dict = None,
    ):
        kwargs = kwargs or {}

        if only_market_hours:
            original_func = func

            def market_hours_wrapper(*args, **kwargs):
                if self._is_market_hours():
                    logger.info(f"Running {job_id} (market is open)")
                    return original_func(*args, **kwargs)
                else:
                    logger.debug(f"Skipping {job_id} (market is closed)")

            func = market_hours_wrapper

        self.scheduler.add_job(
            func,
            trigger=IntervalTrigger(seconds=interval_seconds),
            id=job_id,
            args=args,
            kwargs=kwargs,
            replace_existing=True,
        )

        if job_id not in self.jobs:
            self.jobs.append(job_id)

        logger.info(
            f"Registered interval job: {job_id} (every {interval_seconds}s, market_hours_only={only_market_hours})"
        )

    def add_cron_job(
        self,
        func: Callable,
        cron_expression: str,
        job_id: str,
        only_market_hours: bool = False,
        args: tuple = (),
        kwargs: dict = None,
    ):
        kwargs = kwargs or {}

        if only_market_hours:
            original_func = func

            def market_hours_wrapper(*args, **kwargs):
                if self._is_market_hours():
                    logger.info(f"Running {job_id} (market is open)")
                    return original_func(*args, **kwargs)
                else:
                    logger.debug(f"Skipping {job_id} (market is closed)")

            func = market_hours_wrapper

        parts = cron_expression.split()
        et = pytz.timezone("US/Eastern")
        self.scheduler.add_job(
            func,
            trigger=CronTrigger(
                minute=parts[0] if len(parts) > 0 else "*",
                hour=parts[1] if len(parts) > 1 else "*",
                day=parts[2] if len(parts) > 2 else "*",
                month=parts[3] if len(parts) > 3 else "*",
                day_of_week=parts[4] if len(parts) > 4 else "*",
                timezone=et,
            ),
            id=job_id,
            args=args,
            kwargs=kwargs,
            replace_existing=True,
        )

        if job_id not in self.jobs:
            self.jobs.append(job_id)

        logger.info(
            f"Registered cron job: {job_id} ({cron_expression} EST, market_hours_only={only_market_hours})"
        )

    def _is_market_hours(self) -> bool:
        et = pytz.timezone("US/Eastern")
        now = datetime.now(et)

        # Weekend check
        if now.weekday() >= 5:
            return False

        market_open = now.replace(hour=9, minute=30, second=0, microsecond=0)
        market_close = now.replace(hour=16, minute=0, second=0, microsecond=0)

        return market_open <= now <= market_close

    def start(self):
        if not self.scheduler.running:
            self.scheduler.start()
            logger.info(f"Job scheduler started with {len(self.jobs)} jobs")
        else:
            logger.info("Job scheduler already running")

    def shutdown(self):
        if self.scheduler.running:
            self.scheduler.shutdown()
            logger.info("Job scheduler stopped")
        else:
            logger.info("Job scheduler already stopped")

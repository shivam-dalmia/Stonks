import os
import logging
from datetime import datetime, timedelta
from alpaca.data.historical import StockHistoricalDataClient
from alpaca.data.requests import StockBarsRequest, StockLatestBarRequest
from alpaca.data.timeframe import TimeFrame
from ..stock_config import get_tracked_symbols
import pytz
from alpaca.trading.client import TradingClient
from alpaca.trading.requests import GetCalendarRequest

ET_TZ = pytz.timezone("US/Eastern")
UTC_TZ = pytz.UTC

logger = logging.getLogger(__name__)

TIME_OFFSET = timedelta(minutes=15)


class StockClient:
    def __init__(self):
        self.api_key = os.environ.get("ALPACA_API_KEY")
        self.secret_key = os.environ.get("ALPACA_SECRET_KEY")

        if not self.api_key or not self.secret_key:
            raise ValueError("ALPACA_API_KEY and ALPACA_SECRET_KEY must be set in .env")

        self.client = StockHistoricalDataClient(self.api_key, self.secret_key)

        self.trading_client = TradingClient(self.api_key, self.secret_key)

    def get_latest_bars(self, symbols: list[str] = None):

        if symbols is None:
            symbols = get_tracked_symbols()

        request = StockLatestBarRequest(symbol_or_symbols=symbols, feed="iex")

        latest_bars = self.client.get_stock_latest_bar(request)
        return latest_bars

    def get_historical_bars(
        self, symbols: list[str], start: datetime, end: datetime, timeframe: TimeFrame
    ):
        """
        Get historical bars for symbols in inclusive date range.
        """
        request = StockBarsRequest(
            symbol_or_symbols=symbols,
            timeframe=timeframe,
            start=start,
            end=end,
            feed="iex",
        )

        bars = self.client.get_stock_bars(request)
        return bars.data

    def is_market_open(self) -> bool:
        try:
            clock = self.trading_client.get_clock()

            return clock.is_open
        except Exception as e:
            import logging

            logger = logging.getLogger(__name__)
            logger.error(f"coudln't get market clock from Alpaca: {e}")

            now = datetime.now(ET_TZ)
            if now.weekday() >= 5:
                return False

            market_open = now.replace(hour=9, minute=30, second=0, microsecond=0)
            market_close = now.replace(hour=16, minute=0, second=0, microsecond=0)

            return market_open <= now <= market_close

    def get_last_trading_session(self, reference_et: datetime | None = None) -> dict:
        """
        Returns the most recent closed trading session:
        Should handle holidays and closed days.
        """
        if reference_et is None:
            reference_et = datetime.now(ET_TZ)

        cal = self.trading_client.get_calendar(
            GetCalendarRequest(
                start=(reference_et.date() - timedelta(days=14)),
                end=reference_et.date(),
            )
        )
        if not cal:
            import logging

            logger = logging.getLogger(__name__)
            logger.error("No calendar data returned from Alpaca calendar request.")
            return None

        sessions = []
        for s in cal:
            open_dt = (
                s.open.astimezone(ET_TZ) if s.open.tzinfo else ET_TZ.localize(s.open)
            )
            close_dt = (
                s.close.astimezone(ET_TZ) if s.close.tzinfo else ET_TZ.localize(s.close)
            )

            sessions.append({"date": s.date, "open": open_dt, "close": close_dt})

        now_et = reference_et

        closed_sessions = [s for s in sessions if s["close"] <= now_et]
        if closed_sessions:
            return closed_sessions[-1]

        if len(sessions) >= 2:
            return sessions[-2]

        import logging

        logger = logging.getLogger(__name__)
        logger.error("Unable to determine last trading session.")
        return None

"""
This is the main entrypoint for market routes.
"""

import logging
from datetime import datetime as dt, timedelta
from typing import List
import pytz
from ..stock_client import stock_client
import yfinance as yf
from fastapi import APIRouter, HTTPException, Depends
from ._utils import verify_session_cookie_and_get_user_id

from ..models.market import (
    BarDataPoint,
    BarsResponse,
    QuoteData,
    StockDetailResponse,
    NewsItem,
    NewsResponse,
)
from ..models import ErrorResponse
from ..cache import day_cache
from ..stock_config import get_tracked_symbols
from ..database import stonks_database
from ..database.bars import Granularity
from alpaca.data.timeframe import TimeFrame
import datetime as _dt

logger = logging.getLogger(__name__)

### Load Environment ###

# Nothing for now :)

### Setup Router ###

router = APIRouter()


def convert_bars_to_response(bars_data: List[dict]) -> List[BarDataPoint]:

    cleaned: List[BarDataPoint] = []
    for b in bars_data:
        # Support both cache/DB keys and alpaca-style keys
        ts = b.get("timestamp") or b.get("t")
        op = b.get("open") or b.get("opening_price")
        hi = b.get("high") or b.get("highest_price")
        lo = b.get("low") or b.get("l") or b.get("lowest_price")
        cl = b.get("close") or b.get("closing_price")
        vol = b.get("volume")

        if ts is None or lo is None:
            logger.warning(f"Skipping malformed bar (missing ts/low): {b}")
            continue

        cleaned.append(
            BarDataPoint(
                timestamp=int(ts),
                opening_price=float(op) if op is not None else float(cl or 0),
                highest_price=float(hi) if hi is not None else float(cl or 0),
                lowest_price=float(lo),
                closing_price=float(cl) if cl is not None else float(op or 0),
                volume=int(vol) if vol is not None else 0,
            )
        )

    return cleaned


def fetch_alpaca_bars(symbol: str, window: str) -> List[dict]:
    """Fallback to Alpaca when cache/DB are empty."""
    if not stock_client:
        logger.warning("Alpaca client not available; cannot backfill bars")
        return []

    now = _dt.datetime.now()
    cfg = {
        "day": (TimeFrame.Minute, now - _dt.timedelta(days=5)),
        "week": (TimeFrame.Hour, now - _dt.timedelta(days=30)),
        "month": (TimeFrame.Day, now - _dt.timedelta(days=120)),
        "ytd": (TimeFrame.Day, _dt.datetime(now.year, 1, 1)),
    }.get(window)
    if not cfg:
        return []

    timeframe, start_dt = cfg
    try:
        bars = stock_client.get_historical_bars(
            [symbol], start=start_dt, end=now, timeframe=timeframe
        )
        result: List[dict] = []
        for bar in bars.get(symbol, []):
            result.append(
                {
                    "timestamp": int(bar.timestamp.timestamp()),
                    "open": float(bar.open),
                    "high": float(bar.high),
                    "low": float(bar.low),
                    "close": float(bar.close),
                    "volume": int(bar.volume),
                }
            )
        return result
    except Exception as e:
        logger.warning(f"Alpaca fallback failed for {symbol} {window}: {e}")
        return []


### GET Requests ###


@router.get(
    "/market/bars",
    response_model=List[BarsResponse],
    summary="Retrieve market bar data (OHLCV) for one or more symbols",
    responses={
        200: {
            "model": List[BarsResponse],
            "description": "List of bar data for each requested symbol.",
        },
        400: {
            "model": ErrorResponse,
            "description": "Invalid input (e.g., bad range or granularity).",
        },
        401: {
            "model": ErrorResponse,
            "description": "Invalid session or authentication failed.",
        },
        404: {"model": ErrorResponse, "description": "One or more symbols not found."},
    },
)
def fetch_market_bars(
    symbols: str,
    window: str,
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
):
    """
    GET /market/bars

    Returns historical market OHLCV for the specified symbols, range, and granularity.

    Window is either 'day', 'week', 'month', or 'ytd'.
    'day' returns minute bars from cache
    'week' and 'month' return hour bars from DB + consolidated cache
    'ytd' returns day bars from DB


    This relies on multiple backfill jobs. I may switch this to directly call alpaca if
    any issues pop up with the jobs after integration with FE.
    """

    symbol_list = [s.strip().upper() for s in symbols.split(",")]
    window = window.lower()

    # Validate symbols and window
    if not symbol_list or not all(symbol_list):
        raise HTTPException(
            status_code=400,
            detail=ErrorResponse(
                message="Symbols parameter is required and cannot be empty.", code=400
            ),
        )

    if window not in ["day", "week", "month", "ytd"]:
        raise HTTPException(
            status_code=400,
            detail=ErrorResponse(
                message="Window must be one of: day, week, month, ytd", code=400
            ),
        )

    responses = []

    for symbol in symbol_list:
        if window == "day":
            cache_data = day_cache.read_data_cache(symbol)
            bars = []
            for entry in cache_data:
                try:
                    bars.append(
                        BarDataPoint(
                            timestamp=entry.timestamp,
                            opening_price=entry.open,
                            highest_price=entry.high,
                            lowest_price=entry.low,
                            closing_price=entry.close,
                            volume=entry.volume,
                        )
                    )
                except Exception as e:
                    logger.warning(f"Skipping malformed cache bar for {symbol}: {e}")
            responses.append(BarsResponse(symbol=symbol, bars=bars))

        elif window in ["week", "month"]:
            now = dt.now(pytz.UTC)
            if window == "week":
                start_time = int((now - timedelta(days=7)).timestamp())
            else:
                start_time = int((now - timedelta(days=30)).timestamp())

            db_bars = stonks_database.bars_table.get_bars(
                symbol=symbol, granularity=Granularity.HOUR, start_timestamp=start_time
            )

            hour_bars = day_cache.consolidate_to_hours(symbol)

            # Build full response with both database data and cache data. Refer to presentation 2 for details.
            db_bars.extend(hour_bars)
            bars = convert_bars_to_response(db_bars)
            responses.append(BarsResponse(symbol=symbol, bars=bars))

        elif window == "ytd":
            now = dt.now(pytz.UTC)
            year_start = dt(now.year, 1, 1, tzinfo=pytz.UTC)
            start_time = int(year_start.timestamp())

            db_bars = stonks_database.bars_table.get_bars(
                symbol=symbol, granularity=Granularity.DAY, start_timestamp=start_time
            )
            bars = convert_bars_to_response(db_bars)
            responses.append(BarsResponse(symbol=symbol, bars=bars))

        # # If no bars were found, try Alpaca as a fallback to avoid empty responses.
        # if responses and not responses[-1].bars:
        #     fallback = fetch_alpaca_bars(symbol, window)
        #     if fallback:
        #         responses[-1] = BarsResponse(
        #             symbol=symbol, bars=convert_bars_to_response(fallback)
        #         )

    return responses


@router.get(
    "/market/quotes",
    response_model=List[QuoteData],
    summary="Retrieve the latest market quote data for one or more symbols",
    responses={
        200: {
            "model": List[QuoteData],
            "description": "List of latest quotes for each requested symbol.",
        },
        400: {
            "model": ErrorResponse,
            "description": "Symbols parameter is missing or invalid.",
        },
        401: {
            "model": ErrorResponse,
            "description": "Invalid session or authentication failed.",
        },
        404: {"model": ErrorResponse, "description": "One or more symbols not found."},
    },
)
def fetch_market_quotes(
    symbols: str,
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
):
    """
    GET /api/market/quotes

    Returns the latest available quote (price and timestamp) for the specified symbols.
    """

    symbol_list = [s.strip().upper() for s in symbols.split(",")]

    if not all(symbol_list):
        symbol_list = get_tracked_symbols()

    quotes = []

    for symbol in symbol_list:
        latest_entry = day_cache.read_latest_data_cache(symbol)
        # latest_entry is None if either:
        # 1) the symbol is invalid;
        # 2) the cache is empty for a valid symbol
        if not latest_entry:
            continue
        quotes.append(
            QuoteData(
                symbol=symbol,
                timestamp=latest_entry.timestamp,
                opening_price=latest_entry.open,
                highest_price=latest_entry.high,
                lowest_price=latest_entry.low,
                closing_price=latest_entry.close,
                volume=latest_entry.volume,
            )
        )

    return quotes


@router.get(
    "/market/detail",
    response_model=StockDetailResponse,
    summary="Retrieve key stock details for one symbol",
    responses={
        200: {
            "model": StockDetailResponse,
            "description": "Details for the requested symbol.",
        },
        400: {"model": ErrorResponse, "description": "Symbol is missing or invalid."},
        401: {"model": ErrorResponse, "description": "Auth failed."},
        404: {
            "model": ErrorResponse,
            "description": "Symbol not found data unavailable.",
        },
    },
)
def fetch_stock_detail(
    symbol: str,
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
):
    """
    GET /market/detail

    Returns key details and statistics for a single symbol.
    """

    symbol = symbol.strip().upper()

    if not symbol:
        raise HTTPException(
            status_code=400, detail=ErrorResponse(message="Symbol required.", code=400)
        )

    try:
        previous_close = None
        day_bars = stonks_database.bars_table.get_bars(
            symbol=symbol, granularity=Granularity.DAY, limit=1
        )
        if day_bars:
            previous_close = day_bars[0].get("close")

        today_open = None
        cache_data = day_cache.read_data_cache(symbol)
        if cache_data:
            today_open = cache_data[0].open

        # Call yfinance
        ticker = yf.Ticker(symbol)
        info = ticker.info

        stats_data = {
            "symbol": symbol,
            "previous_close": previous_close,
            "today_open": today_open,
            "market_cap": info.get("marketCap"),
            "beta": info.get("beta"),
            "pe_ratio": info.get("trailingPE"),
            "eps": info.get("trailingEps"),
            "dividend_yield": info.get("dividendYield"),
            "year_high": info.get("fiftyTwoWeekHigh"),
            "year_low": info.get("fiftyTwoWeekLow"),
            "sector": info.get("sector"),
            "industry": info.get("industry"),
            "description": info.get("longBusinessSummary"),
            "employees": info.get("fullTimeEmployees"),
            "city": info.get("city"),
            "state": info.get("state"),
            "country": info.get("country"),
            "website": info.get("website"),
            "ceo": (
                info.get("companyOfficers", [{}])[0].get("name")
                if info.get("companyOfficers")
                else None
            ),
        }

        return StockDetailResponse(**stats_data)

    except Exception as e:
        logger.error(f"Failed to get detail for {symbol}: {e}")
        raise HTTPException(
            status_code=404,
            detail=ErrorResponse(
                message=f"Unable to get detail for symbol {symbol}.", code=404
            ),
        )


@router.get(
    "/market/news",
    response_model=NewsResponse,
    summary="Get recent articles for one symbol",
    responses={
        200: {
            "model": NewsResponse,
            "description": "Recent articles.",
        },
        400: {"model": ErrorResponse, "description": "Symbol required."},
        401: {"model": ErrorResponse, "description": "Auth failed."},
        404: {
            "model": ErrorResponse,
            "description": "Symbol not found or news unavailable.",
        },
    },
)
def fetch_stock_news(
    symbol: str,
    limit: int = 5,
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
):
    """
    GET /market/news

    Returns recent news articles for a single symbol using yfinance.
    Articles ordered by published time (newest first).
    """

    symbol = symbol.strip().upper()

    if not symbol:
        raise HTTPException(
            status_code=400, detail=ErrorResponse(message="Symbol required.", code=400)
        )

    if limit < 1 or limit > 50:
        raise HTTPException(
            status_code=400,
            detail=ErrorResponse(
                message="Limit must be between 1 and 50 (default is 5).", code=400
            ),
        )

    try:
        ticker = yf.Ticker(symbol)
        news_data = ticker.news

        if not news_data:
            return NewsResponse(symbol=symbol, news=[])

        news_items = []
        for article in news_data:

            content = article.get("content", {})

            thumbnail_url = None
            thumbnail_data = content.get("thumbnail", {})
            if thumbnail_data and "resolutions" in thumbnail_data:
                resolutions = thumbnail_data["resolutions"]
                if resolutions:
                    thumbnail_url = resolutions[0].get("url")

            provider = content.get("provider", {})
            publisher_name = provider.get("displayName", "Unknown")

            pub_time = content.get("providerPublishTime", 0)
            if not pub_time:

                pub_date = content.get("pubDate")
                if pub_date:

                    try:
                        parsed_dt = dt.fromisoformat(pub_date.replace("Z", "+00:00"))
                        pub_time = int(parsed_dt.timestamp())
                    except Exception:
                        pub_time = 0

            article_link = ""
            canonical_url = content.get("canonicalUrl", {})
            if canonical_url:
                article_link = canonical_url.get("url", "")

            if not article_link:
                click_through_url = content.get("clickThroughUrl", {})
                if click_through_url:
                    article_link = click_through_url.get("url", "")

            news_item = NewsItem(
                title=content.get("title", ""),
                publisher=publisher_name,
                link=article_link,
                published_time=pub_time,
                thumbnail=thumbnail_url,
                summary=content.get("summary"),
            )
            news_items.append(news_item)

        news_items.sort(key=lambda x: x.published_time, reverse=True)
        news_items = news_items[:limit]

        return NewsResponse(symbol=symbol, news=news_items)

    except Exception as e:
        logger.error(f"Failed to get news for {symbol}: {e}")
        raise HTTPException(
            status_code=404,
            detail=ErrorResponse(
                message=f"Unable to get news for symbol {symbol}.", code=404
            ),
        )


### PUT Requests ###

# None for now :)


### POST Requests ###

# None for now :)


### PATCH Requests ###

# None for now :)


### DELETE Requests ###

# None for now :)

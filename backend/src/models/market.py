"""
This file contains the pydantic models for the fastapi market routes.
"""

from typing import List
from pydantic import BaseModel

### Request Models ###

### Response Models ###


class BarDataPoint(BaseModel):
    """
    Pydantic model representing a single historical market bar (Open, High, Low, Close, Volume).

    Attributes:
        timestamp (int): Unix timestamp in seconds for the close of the bar.
        opening_price (float): Open price for the period.
        highest_price (float): High price for the period.
        lowest_price (float): Low price for the period.
        closing_price (float): Close price for the period.
        volume (int): Volume (number of shares/contracts traded) during the period.
    """

    timestamp: int
    opening_price: float
    highest_price: float
    lowest_price: float
    closing_price: float
    volume: int


class BarsResponse(BaseModel):
    """
    Pydantic model representing the historical bar data response for a single symbol.
    Used for the GET /api/market/bars endpoint.

    Attributes:
        symbol (str): The ticker symbol (e.g., 'AAPL', 'MSFT').
        bars (List[BarDataPoint]): An ordered list of market bars, typically from oldest to newest.
    """

    symbol: str
    bars: List[BarDataPoint]


class QuoteData(BaseModel):
    """
    Pydantic model representing a real-time or delayed market quote for a single symbol.
    Used for the GET /api/market/quotes endpoint.

    Attributes:
        symbol (str): The ticker symbol (e.g., 'AAPL', 'MSFT').
        timestamp (int): Unix timestamp of when the quote was recorded.
        o (float): Open price for the period.
        h (float): High price for the period.
        l (float): Low price for the period.
        c (float): Close price for the period.
        v (int): Volume (number of shares/contracts traded) during the period.
    """

    symbol: str
    timestamp: int
    opening_price: float
    highest_price: float
    lowest_price: float
    closing_price: float
    volume: int


class StockDetailResponse(BaseModel):
    symbol: str
    previous_close: float | None = None
    today_open: float | None = None
    market_cap: int | None = None
    beta: float | None = None
    pe_ratio: float | None = None
    eps: float | None = None
    dividend_yield: float | None = None
    year_high: float | None = None
    year_low: float | None = None
    sector: str | None = None
    industry: str | None = None
    description: str | None = None
    employees: int | None = None
    city: str | None = None
    state: str | None = None
    country: str | None = None
    website: str | None = None
    ceo: str | None = None


class NewsItem(BaseModel):
    title: str
    publisher: str
    link: str
    published_time: int
    thumbnail: str | None = None
    summary: str | None = None


class NewsResponse(BaseModel):
    symbol: str
    news: List[NewsItem]

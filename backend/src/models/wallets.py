"""
This file contains the pydantic models for the fastapi wallets routes.
"""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel

### Request Models ###


class NewWalletRequest(BaseModel):
    """
    Pydantic model for the request body when creating a new wallet via POST /api/wallets.

    Attributes:
        name (str): The desired human-readable name for the new wallet (e.g., 'Vacation Savings', 'Day Trading Fund').
        starting_cash (float): The initial amount of cash to fund the wallet with. Must be non-negative.
    """

    name: str
    starting_cash: float


class WalletRenameRequest(BaseModel):
    """
    Pydantic model for the request body when renaming a wallet via PUT /api/wallets.

    Attributes:
        wallet_uuid (str): The unique identifier of the wallet to rename.
        new_name (str): The new human-readable name for the wallet.
    """

    wallet_uuid: str
    new_name: str


### Response Models ###


class Wallet(BaseModel):
    """
    Pydantic model representing a single financial wallet or account.

    Attributes:
        wallet_uuid (int): A unique identifier for the wallet.
        name (str): A human-readable name or nickname for the wallet (e.g., 'Retirement Fund', 'Spending Account').
        starting_cash (float): The initial amount of cash deposited into the wallet when it was created.
        cash (float): The current liquid cash balance available in the wallet.
        total_market_value (float): The total market value of all non-cash assets (e.g., stocks, bonds) held in the wallet.
        time_of_last_update (int): A Unix timestamp indicating when the wallet's data (cash, holdings, market value) was last synchronized or updated.
        current_holdings (Dict[str, Any]): A dictionary representing the current inventory of assets, where keys are asset symbols (e.g., 'AAPL') and values are the detailed holding data (e.g., quantity, average cost).
    """

    wallet_uuid: str
    name: str
    starting_cash: float
    cash: float
    total_market_value: float
    time_of_last_update: int
    current_holdings: Dict[str, Any]


class TimeseriesDataPoint(BaseModel):
    """
    Represents a single data point in the wallet time-series.

    Attributes:
        timestamp (int): A Unix timestamp representing the moment this data point was recorded.
        cash (float): The cash balance of the wallet at this specific point in time.
        total_market_value (float): The total market value of all assets (excluding cash) in the wallet at this specific point in time.
    """

    timestamp: int
    cash: float
    total_market_value: float


class WalletTimeseriesResponse(BaseModel):
    """
    The complete response structure for the /api/wallets/{id}/timeseries endpoint,
    containing the requested historical data.

    Attributes:
        wallet_uuid (int): The ID of the wallet the time-series data belongs to.
        start_timestamp (Optional[int]): The start of the requested time range in Unix seconds (optional).
        end_timestamp (Optional[int]): The end of the requested time range in Unix seconds (optional).
        data (List[TimeseriesDataPoint]): An ordered list of time-series data points captured over the requested range.
    """

    wallet_uuid: str
    start_timestamp: Optional[int]
    end_timestamp: Optional[int]
    data: List[TimeseriesDataPoint]


class PortfolioPerformanceSeries(BaseModel):
    """
    Simplified timeseries shape for frontend portfolio performance chart.
    """

    time: List[int]
    value: List[float]

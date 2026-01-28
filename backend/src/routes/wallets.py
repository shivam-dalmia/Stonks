"""
This is the main entrypoint for wallets routes.
"""

import uuid
from typing import List, Optional, Union
from fastapi import APIRouter, Depends, HTTPException
from ..database.bars import BarsTable, Granularity
import time

from ._utils import verify_session_cookie_and_get_user_id

from ..models.wallets import (
    NewWalletRequest,
    WalletRenameRequest,
    TimeseriesDataPoint,
    Wallet,
    WalletTimeseriesResponse,
    PortfolioPerformanceSeries,
)
from ..models import ErrorResponse
from ..database import stonks_database

### Load Environment ###

# Nothing for now :)

### Setup Router ###

router = APIRouter()

### GET Requests ###


@router.get(
    "/wallets",
    response_model=Union[Wallet, List[Wallet]],
    summary="Retrieve one or all user wallets",
    responses={
        200: {
            "model": Union[Wallet, List[Wallet]],
            "description": "A single wallet if 'wallet_uuid' is provided, otherwise a list of all current user's wallets.",
        },
        404: {"model": ErrorResponse, "description": "Wallet not found."},
        401: {
            "model": ErrorResponse,
            "description": "Invalid session or authentication failed.",
        },
        500: {"model": ErrorResponse, "description": "Internal server error."},
    },
)
def fetch_user_wallets(
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
    wallet_uuid: Optional[str] = None,
):
    """
    GET /wallets

    Returns a single wallet if 'wallet_uuid' is provided as a query parameter,
    otherwise returns a list of the current user's wallets.
    """
    try:
        wallets_table = stonks_database.wallets_table

        # Get all wallets for this user
        wallet_dicts = wallets_table.list_wallets(user_id)

        # If no wallet_uuid is provided return all
        if wallet_uuid is None:
            return [Wallet(**wd) for wd in wallet_dicts]

        # Otherwise, find the wallet with matching wallet_uuid
        for wd in wallet_dicts:
            if str(wd.get("wallet_uuid")) == str(wallet_uuid):
                return Wallet(**wd)

        # No matching wallet found
        raise HTTPException(status_code=404, detail="Wallet not found")

    except HTTPException:
        # Re-raise HTTPExceptions (like 404) without modification
        raise
    except Exception as e:
        # Only catch non-HTTP exceptions and convert to 500
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")


@router.get(
    "/api/wallets/{wallet_uuid}/timeseries",
    response_model=WalletTimeseriesResponse,
    summary="Fetch time-series data for a specific wallet",
    responses={
        200: {
            "model": WalletTimeseriesResponse,
            "description": "Time-series data for the specified wallet.",
        },
        404: {"model": ErrorResponse, "description": "Wallet not found."},
        401: {
            "model": ErrorResponse,
            "description": "Invalid session or authentication failed.",
        },
    },
)
async def get_wallet_timeseries(
    wallet_uuid: str,
    start_timestamp: Optional[int] = None,
    end_timestamp: Optional[int] = None,
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
):
    """
    Fetches time-series data for a specific wallet, optionally constrained by a time range.
    """
    # Set timestamps
    if start_timestamp is None:
        start_timestamp = 1420153303
    if end_timestamp is None:
        end_timestamp = int(time.time())

    # Get wallet and transactions
    wallets_table = stonks_database.wallets_table
    transactions_table = stonks_database.transactions_table
    bars_table = stonks_database.bars_table

    # Get wallet info
    curr_wallet = wallets_table.get_wallet_by_uuid(wallet_uuid)
    if curr_wallet is None:
        raise HTTPException(status_code=404, detail="Wallet not found")

    # Get all transactions for this wallet (filter by time range)
    wallet_transactions = transactions_table.list_recent_transactions(
        wallet_uuid
    )  # Large enough limit

    DAY = 86400
    market_data = []

    curr_ts = end_timestamp
    while curr_ts >= start_timestamp:
        market_data.append({"timestamp": curr_ts})
        curr_ts -= DAY

    # Reverse transactions (most recent first)
    wallet_transactions.sort(key=lambda tx: tx["timestamp"], reverse=True)
    j = 0  # pointer into wallet_transactions

    # Initialize state from current positions
    curr_positions = {
        p["symbol"]: p.copy() for p in wallets_table.list_positions(wallet_uuid)
    }
    curr_cash = curr_wallet["cash"]
    data = []
    prev_ts = int(time.time())

    day_num = 1
    for day in market_data:
        curr_ts = day["timestamp"]
        day_num += 1
        # processes request, then transactions happen after we evaluate cur position
        while (
            j < len(wallet_transactions)
            and curr_ts < wallet_transactions[j]["timestamp"] <= prev_ts
        ):
            tx = wallet_transactions[j]
            symbol = tx["symbol"]
            qty = float(tx["qty"])
            price = float(tx["price"])

            if qty > 0:
                ## BUY
                curr_positions.setdefault(symbol, {"qty": 0, "avg_cost": price})
                curr_positions[symbol]["qty"] -= qty
                curr_cash += qty * price

                if curr_positions[symbol]["qty"] == 0:
                    del curr_positions[symbol]
            elif qty < 0:
                # SELL
                sell_qty = -qty
                curr_positions.setdefault(symbol, {"qty": 0, "avg_cost": price})
                curr_positions[symbol]["qty"] += sell_qty
                curr_cash -= sell_qty * price
            j += 1

        # get market value
        total_market_value = compute_portfolio_value(
            curr_positions, curr_ts, bars_table
        )

        data.append(
            TimeseriesDataPoint(
                timestamp=curr_ts,
                cash=curr_cash,
                total_market_value=total_market_value,
            )
        )
        prev_ts = curr_ts

    response = WalletTimeseriesResponse(
        wallet_uuid=str(wallet_uuid),
        start_timestamp=start_timestamp,
        end_timestamp=end_timestamp,
        data=data,
    )

    return response


def compute_portfolio_value(curr_positions, curr_ts, bars_table: BarsTable):
    """
    Compute the total market value of the current positions at the given timestamp.
    Args:
        curr_positions (dict): A dictionary of current positions with symbols as keys.
        curr_ts (int): The current timestamp to find the closest market data.
        bars_table: A reference to the bars table held by the stonks database
    Returns:
        float: The total market value of the portfolio.
    """
    total_market_value = 0.0

    for symbol, position in curr_positions.items():
        qty = position["qty"]

        bars = bars_table.get_bars(
            symbol, Granularity.DAY, end_timestamp=curr_ts, limit=1
        )
        if bars:

            most_recent_bar = bars[-1]
            closing_price = most_recent_bar["close"]

            total_market_value += qty * closing_price
    return total_market_value


@router.get(
    "/api/portfolio/performance",
    response_model=PortfolioPerformanceSeries,
    summary="Portfolio performance timeseries",
)
async def get_portfolio_performance(
    portfolio_id: str,
    timeframe: str,
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
):
    """
    Returns a simplified time/value series for the requested portfolio.
    """
    wallet = stonks_database.wallets_table.get_wallet_by_uuid(portfolio_id)
    if not wallet or wallet.get("user_sub") != user_id:
        raise HTTPException(status_code=404, detail="Wallet not found")

    lookbacks = {
        "1d": 86400,
        "1w": 86400 * 7,
        "1m": 86400 * 30,
        "1y": 86400 * 365,
    }

    if timeframe not in lookbacks:
        raise HTTPException(status_code=400, detail="Invalid timeframe")

    end_ts = int(time.time())
    start_ts = end_ts - lookbacks[timeframe]

    # Lightweight series: use starting cash as baseline and current snapshot as latest.
    current_value = float(wallet.get("cash", 0.0)) + float(
        wallet.get("total_market_value", 0.0)
    )
    start_value = float(wallet.get("starting_cash", current_value))

    return PortfolioPerformanceSeries(
        time=[start_ts, end_ts],
        value=[start_value, current_value],
    )


### PUT Requests ###


@router.put(
    "/wallets",
    response_model=Union[Wallet, ErrorResponse],
    summary="Rename an existing wallet",
    responses={
        200: {"model": Wallet, "description": "The newly renamed wallet."},
        401: {
            "model": ErrorResponse,
            "description": "Invalid session or authentication failed.",
        },
        404: {"model": ErrorResponse, "description": "No wallet with that UUID exists"},
        500: {"model": ErrorResponse, "description": "Internal server error."},
    },
)
def rename_user_wallet(
    wallet_data: WalletRenameRequest,
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
):
    """
    PUT /api/wallets

    Renames an existing wallet for the logged in user using wallet_uuid.
    """
    wallets_table = stonks_database.wallets_table

    # Find the wallet with the given UUID for this user
    wallet_dicts = wallets_table.list_wallets(user_id)
    target_wallet = None
    for wd in wallet_dicts:
        if str(wd.get("wallet_uuid")) == str(wallet_data.wallet_uuid):
            target_wallet = wd
            break

    if not target_wallet:
        raise HTTPException(status_code=404, detail="No wallet with that UUID exists")

    wallet_uuid = target_wallet["wallet_uuid"]

    # Update the wallet name in the database
    try:
        wallet_row_key = f"USER#{user_id}#WALLET#{wallet_uuid}".encode("utf-8")
        wallet_row = wallets_table.table.direct_row(wallet_row_key)
        wallet_row.set_cell("wallet_data", "name", wallet_data.new_name.encode("utf-8"))
        wallet_row.commit()
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Failed to rename wallet: {str(e)}"
        )

    # Fetch the updated wallet
    updated_wallet = wallets_table.get_wallet_by_uuid(wallet_uuid)
    if updated_wallet is None:
        raise HTTPException(status_code=500, detail="Failed to fetch updated wallet.")
    return Wallet(**updated_wallet)


### POST Requests ###


@router.post(
    "/wallets",
    response_model=Union[Wallet, ErrorResponse],
    summary="Create a new wallet",
    responses={
        200: {"model": Wallet, "description": "The newly created wallet."},
        400: {
            "model": ErrorResponse,
            "description": "Invalid input (e.g., negative starting cash or missing name).",
        },
        401: {
            "model": ErrorResponse,
            "description": "Invalid session or authentication failed.",
        },
        409: {
            "model": ErrorResponse,
            "description": "A wallet with the same name already exists for this user.",
        },
        500: {"model": ErrorResponse, "description": "Internal server error."},
    },
)
def create_user_wallet(
    wallet_data: NewWalletRequest,
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
):
    """
    POST /api/wallets

    Given the wallet name and starting_cash amount, creates a new wallet for the logged in user.
    """
    wallets_table = stonks_database.wallets_table
    # Generate a new wallet UUID
    new_wallet_uuid = str(uuid.uuid4())

    # Actually create the wallet in the database
    try:
        wallets_table.create_wallet(
            user_sub=user_id,
            wallet_uuid=new_wallet_uuid,
            name=wallet_data.name,
            starting_cash=wallet_data.starting_cash,
        )
    except Exception as e:
        error_message = str(e)
        if "same name" in error_message:
            raise HTTPException(status_code=409, detail=error_message)
        elif "Invalid input" in error_message or "negative" in error_message:
            raise HTTPException(status_code=400, detail=error_message)
        else:
            raise HTTPException(status_code=500, detail=error_message)

    # Fetch the created wallet from DB
    wallet_dict = wallets_table.get_wallet_by_uuid(new_wallet_uuid)
    if wallet_dict is None:
        raise HTTPException(status_code=500, detail="Failed to create wallet.")
    return Wallet(**wallet_dict)


### PATCH Requests ###

# None for now :)


### DELETE Requests ###


@router.delete(
    "/wallets",
    status_code=204,
    summary="Delete a new wallet",
    responses={
        401: {
            "model": ErrorResponse,
            "description": "Invalid session or authentication failed.",
        },
        500: {"model": ErrorResponse, "description": "Internal server error."},
    },
)
async def delete_wallet(
    wallet_uuid: str,
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
):
    wallets_table = stonks_database.wallets_table
    wallets_table.delete_wallet(user_sub=user_id, wallet_uuid=wallet_uuid)

"""
This is the main entrypoint for transactions routes.
"""

import time

from typing import List, Union
from fastapi import APIRouter, Depends, HTTPException, status
from ..cache import day_cache

from ._utils import verify_session_cookie_and_get_user_id

from ..models.transactions import (
    TransactionHistoryItem,
    TransactionRequest,
    TransactionResponse,
)
from ..models import ErrorResponse

from ..database import stonks_database
from ..stock_client import stock_client
import logging

### Load Environment ###

# Nothing for now :)

### Setup Router ###

router = APIRouter()

### GET Requests ###


@router.get(
    "/transactions",
    response_model=Union[List[TransactionHistoryItem], ErrorResponse],
    summary="Get transaction history for a wallet",
    responses={
        200: {
            "model": List[TransactionHistoryItem],
            "description": "List of transactions for the specified range.",
        },
        400: {
            "model": ErrorResponse,
            "description": "Invalid input (e.g., malformed range).",
        },
        401: {
            "model": ErrorResponse,
            "description": "Invalid session or authentication failed.",
        },
        404: {
            "model": ErrorResponse,
            "description": "Wallet not found or user does not own the wallet.",
        },
    },
)
def get_transactions_history(
    wallet_uuid: str,
    start_timestamp: Union[int, None],
    end_timestamp: Union[int, None],
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
):
    """
    GET /api/transactions?wallet_uuid, start_timestamp, end_timestamp

    Given the wallet_uuid, returns a list of transactions that took place
    within the specified Unix timestamp range (inclusive).
    If no timestamps are provided, a default range (e.g., last 30 days) should be used.
    """

    # --- Input Validation ---

    # Validate timestamp range
    if (
        start_timestamp is not None
        and end_timestamp is not None
        and start_timestamp > end_timestamp
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="start_timestamp cannot be greater than end_timestamp",
        )

    # Validate timestamp values are positive
    if start_timestamp is not None and start_timestamp < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="start_timestamp must be a positive integer",
        )

    if end_timestamp is not None and end_timestamp < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="end_timestamp must be a positive integer",
        )

    # --- Wallet Ownership Verification ---

    # Get user's wallets to verify ownership
    try:
        user_wallets = stonks_database.wallets_table.list_wallets(user_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve user wallets",
        )

    # Check if the wallet exists and belongs to the user
    wallet_found = False

    for wallet in user_wallets:
        if wallet.get("wallet_uuid") == wallet_uuid:
            wallet_found = True
            wallet_uuid = wallet.get("wallet_uuid")
            break

    if not wallet_found:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Wallet not found or user does not own the wallet",
        )

    # --- Time Range Processing ---

    # If both timestamps are None, use default range (last 30 days)
    if start_timestamp is None and end_timestamp is None:
        current_time = int(time.time())
        end_timestamp = current_time
        start_timestamp = current_time - (30 * 24 * 60 * 60)  # 30 days ago

    # If only start_timestamp is provided, set end_timestamp to current time
    elif start_timestamp is not None and end_timestamp is None:
        end_timestamp = int(time.time())

    # If only end_timestamp is provided, set start_timestamp to 30 days before end
    elif start_timestamp is None and end_timestamp is not None:
        start_timestamp = end_timestamp - (30 * 24 * 60 * 60)  # 30 days before end

    # --- Fetch Transactions from Database ---

    try:
        # Use the database method to get transactions within the time range
        # NOTE: The current database implementation doesn't have time range filtering
        # Get recent transactions and filter them
        raw_transactions = stonks_database.transactions_table.list_recent_transactions(
            wallet_uuid
        )

        # Filter transactions by time range
        filtered_transactions = []
        for transaction in raw_transactions:
            transaction_time = transaction.get("timestamp", 0)
            if start_timestamp <= transaction_time <= end_timestamp:
                filtered_transactions.append(transaction)

        # Convert to TransactionHistoryItem format
        transaction_history = []
        for transaction in filtered_transactions:
            # Map database fields to response model
            qty_value = float(transaction.get("qty", 0))
            tx_type = "BUY" if qty_value > 0 else "SELL" if qty_value < 0 else ""
            transaction_item = TransactionHistoryItem(
                transaction_id=transaction.get("event_uuid", ""),
                transaction_type=tx_type,
                symbol=transaction.get("symbol"),
                quantity=abs(qty_value),  
                price_per_share=float(transaction.get("price", 0.0)),
                transaction_time=int(transaction.get("timestamp", 0)),
            )
            transaction_history.append(transaction_item)

        # Sort by transaction time (most recent first)
        transaction_history.sort(key=lambda x: x.transaction_time, reverse=True)

        return transaction_history

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve transaction history: {str(e)}",
        )


### PUT Requests ###

# None for now :)


### POST Requests ###


@router.post(
    "/buy",
    response_model=Union[TransactionResponse, ErrorResponse],
    summary="market order buy stock",
)
def buy_stock(
    transaction_data: TransactionRequest,
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
):

    if transaction_data.qty <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Quantity must be greater than 0",
        )

    latest_bar = day_cache.read_latest_data_cache(transaction_data.symbol)

    if not latest_bar and stock_client:
        try:
            lb = stock_client.get_latest_bars([transaction_data.symbol]).get(
                transaction_data.symbol
            )
            if lb:
                latest_bar = lb
        except Exception as e:
            logging.getLogger(__name__).warning(
                f"Fallback latest bar fetch failed: {e}"
            )

    if not latest_bar:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Pricing information not found in cache",
        )

    # Alpaca latest bar object uses .close; cache entries also expose close
    price = latest_bar.close

    total_cost = price * transaction_data.qty

    wallet = stonks_database.wallets_table.get_wallet_by_uuid(
        transaction_data.wallet_uuid
    )

    if wallet is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Wallet not found",
        )

    if wallet.get("user_sub") != user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User does not own the wallet",
        )

    if wallet.get("cash", 0) < total_cost:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Insufficient cash in wallet.",
        )

    stonks_database.transactions_table.add_transaction(
        wallet_uuid=transaction_data.wallet_uuid,
        symbol=transaction_data.symbol,
        qty=transaction_data.qty,
        price=price,
        wallets_table=stonks_database.wallets_table,
    )

    return TransactionResponse(
        status="success",
        message=f"bought {transaction_data.qty} shares of {transaction_data.symbol}.",
        transaction_type="BUY",
        symbol=transaction_data.symbol,
        quantity=transaction_data.qty,
        price_per_share=price,
    )


@router.post(
    "/sell",
    response_model=Union[TransactionResponse, ErrorResponse],
    summary="market order sell stock",
)
def sell_stock(
    transaction_data: TransactionRequest,
    user_id: str = Depends(verify_session_cookie_and_get_user_id),
):

    if transaction_data.qty <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Quantity must be greater than 0",
        )

    latest_bar = day_cache.read_latest_data_cache(transaction_data.symbol)

    if not latest_bar and stock_client:
        try:
            lb = stock_client.get_latest_bars([transaction_data.symbol]).get(
                transaction_data.symbol
            )
            if lb:
                latest_bar = lb
        except Exception as e:
            logging.getLogger(__name__).warning(
                f"Fallback latest bar fetch failed: {e}"
            )

    if not latest_bar:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Pricing information not found in cache",
        )

    price = latest_bar.close

    wallet = stonks_database.wallets_table.get_wallet_by_uuid(
        transaction_data.wallet_uuid
    )

    if wallet is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Wallet not found",
        )

    if wallet.get("user_sub") != user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User does not own the wallet",
        )

    current_holdings = wallet.get("current_holdings", {})
    if transaction_data.symbol not in current_holdings:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You do not own any shares of this stock",
        )

    existing = current_holdings[transaction_data.symbol]
    existing_qty = existing.get("qty", 0)

    if existing_qty < transaction_data.qty:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Insufficient shares.",
        )

    stonks_database.transactions_table.add_transaction(
        wallet_uuid=transaction_data.wallet_uuid,
        symbol=transaction_data.symbol,
        qty=-transaction_data.qty,
        price=price,
        wallets_table=stonks_database.wallets_table,
    )

    return TransactionResponse(
        status="success",
        message=f"sold {transaction_data.qty} shares of {transaction_data.symbol}.",
        transaction_type="SELL",
        symbol=transaction_data.symbol,
        quantity=transaction_data.qty,
        price_per_share=price,
    )


### PATCH Requests ###

# None for now :)


### DELETE Requests ###

# None for now :)

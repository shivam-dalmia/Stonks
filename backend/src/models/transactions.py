"""
This file contains the pydantic models for the fastapi transactions routes.
"""

from pydantic import BaseModel

### Request Models ###


class TransactionRequest(BaseModel):
    """
    Pydantic model for the request body when executing a stock transaction (buy/sell).

    Attributes:
        wallet_uuid (str): The UUID of the user's wallet.
        symbol (str): The stock symbol (e.g., AAPL). Must have at least one character.
        qty (int): The number of shares to buy/sell. Must be a positive integer (greater than or equal to 1).
    """

    wallet_uuid: str
    symbol: str
    qty: float


### Response Models ###


class TransactionHistoryItem(BaseModel):
    """
    Pydantic model representing a single recorded transaction in the history.

    Attributes:
        transaction_id (str): A unique identifier for the transaction.
        transaction_type (str): The type of transaction ('BUY', 'SELL').
        symbol (str | None): The stock symbol involved (e.g., AAPL). None for cash transactions.
        quantity (int | None): The number of shares transacted. None for cash transactions.
        price_per_share (float | None): The execution price for one share. None for cash transactions.
        cash_amount (float | None): The cash amount transacted (for DEPOSIT/WITHDRAW).
        transaction_time (str): Unix seconds timestamp of the transaction.
    """

    transaction_id: str
    transaction_type: str
    symbol: str | None = None
    quantity: float | None = None
    price_per_share: float | None = None
    cash_amount: float | None = None
    transaction_time: int


class TransactionResponse(BaseModel):
    """
    Pydantic model for the response body after a successful stock transaction.

    Attributes:
        status (str): The status of the transaction, defaults to 'success'.
        message (str): A human-readable message confirming the transaction details.
        transaction_type (str): The type of transaction (e.g., 'BUY' or 'SELL').
        symbol (str): The stock symbol involved (e.g., AAPL).
        quantity (int): The number of shares transacted.
        price_per_share (float): The execution price for one share.
    """

    status: str
    message: str
    transaction_type: str
    symbol: str
    quantity: float
    price_per_share: float

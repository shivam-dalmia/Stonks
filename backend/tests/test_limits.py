import uuid

import pytest
from backend.src.database import StonksDatabase, stonks_database


@pytest.fixture
def stonks_db() -> StonksDatabase:
    return stonks_database


def test_add_and_list_limits(stonks_db: StonksDatabase):
    """
    Basic CRUD test:
      - Insert a limit order
      - Read it back via list_active_limits_for_wallet
    """

    wallet_uuid = str(uuid.uuid4())
    symbol = "AAPL"
    side = "buy"
    qty = 5
    limit_price = 150.0

    # Insert new limit order
    limit_row_key = stonks_db.limits_table.add_limit_order(
        wallet_uuid=wallet_uuid,
        symbol=symbol,
        side=side,
        qty=qty,
        limit_price=limit_price,
    )

    # The row key should start with expected prefix
    assert limit_row_key.startswith(f"LIMIT#{wallet_uuid}#")

    # Read back limits for this wallet
    limits = stonks_db.limits_table.list_active_limits_for_wallet(wallet_uuid)

    assert len(limits) == 1
    found = limits[0]

    assert found["wallet_uuid"] == wallet_uuid
    assert found["symbol"] == symbol
    assert found["side"] == side
    assert float(found["qty"]) == qty
    assert float(found["limit_price"]) == limit_price
    assert found["status"] == "active"


def test_delete_limit(stonks_db: StonksDatabase):
    """
    Delete a limit order and verify it no longer appears.
    """

    wallet_uuid = str(uuid.uuid4())
    symbol = "TSLA"

    # Create one limit
    row_key = stonks_db.limits_table.add_limit_order(
        wallet_uuid=wallet_uuid,
        symbol=symbol,
        side="buy",
        qty=10,
        limit_price=120.0,
    )

    # Ensure it's there
    limits = stonks_db.limits_table.list_active_limits_for_wallet(wallet_uuid)
    assert len(limits) == 1

    # Delete the limit order
    stonks_db.limits_table.cancel_limit_order(row_key)

    # Should now be empty
    limits = stonks_db.limits_table.list_active_limits_for_wallet(wallet_uuid)
    assert len(limits) == 0

def test_fulfill_limit_order(stonks_db: StonksDatabase):
    """
    Tests the helper that converts a limit into a real transaction.
    """

    wallet_uuid = str(uuid.uuid4())
    symbol = "MSFT"

    # Create a wallet with enough starting cash so the buy can succeed
    stonks_db.wallets_table.create_wallet(
        user_sub="test-user",          
        wallet_uuid=wallet_uuid,
        name="Test Wallet",
        starting_cash=100000.0,
    )

    # Add one limit order
    row_key = stonks_db.limits_table.add_limit_order(
        wallet_uuid=wallet_uuid,
        symbol=symbol,
        side="buy",
        qty=3,
        limit_price=200.0,
    )

    # Fulfill it at price 195.00 (i.e. buy)
    stonks_db.limits_table.fulfill_limit_order(
        row_key=row_key,
        fill_price=195.00,
        wallets_table=stonks_db.wallets_table,
        transactions_table=stonks_db.transactions_table,
    )

    # Ensure the limit was removed
    limits = stonks_db.limits_table.list_active_limits_for_wallet(wallet_uuid)
    assert len(limits) == 0

    # Check that a transaction got created
    txns = stonks_db.transactions_table.list_recent_transactions(wallet_uuid)
    assert len(txns) == 1
    txn = txns[0]

    assert txn["symbol"] == symbol
    assert float(txn["qty"]) == 3.0
    assert float(txn["price"]) == 195.0

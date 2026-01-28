# backend/tests/test_wallets.py


from fastapi.testclient import TestClient
from unittest.mock import patch

from backend.src.main import app
from backend.src.routes._utils import verify_session_cookie_and_get_user_id

client = TestClient(app)
DAY = 86400  # seconds in a day

def generate_daily_timestamps(start_ts, end_ts):
    """Generate timestamps for each day in the range, from end_ts backwards to start_ts."""
    timestamps = []
    ts = end_ts
    while ts >= start_ts:
        timestamps.append(ts)
        ts -= DAY
    return timestamps


def test_market_value_changes_with_prices_constant_holdings():
    """Holdings remain constant; only prices change."""
    wallet_uuid = "wallet_constant_holdings"
    mock_wallet = {"wallet_uuid": wallet_uuid, "cash": 1000.0}

    # Holdings constant: 10 shares of AAPL
    mock_positions = [{"symbol": "AAPL", "qty": 10, "avg_cost": 150.0}]

    # Transactions empty
    mock_transactions = []

    # Price varies per day
    start_ts = 1609459200  # 2021-01-01
    end_ts = 1609632000    # 2021-01-03
    daily_prices = [150, 155, 160]  # correspond to each day from oldest to newest

    timestamps = generate_daily_timestamps(start_ts, end_ts)

    # Create a mapping timestamp -> bar
    price_map = {ts: [{"timestamp": ts, "close": daily_prices[i]}]
                 for i, ts in enumerate(reversed(timestamps))}

    def mock_get_bars(symbol, granularity, end_timestamp, limit):
        return price_map.get(end_timestamp, [])

    app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"

    with patch("backend.src.routes.wallets.stonks_database") as mock_db:
        mock_db.wallets_table.get_wallet_by_uuid.return_value = mock_wallet
        mock_db.wallets_table.list_positions.return_value = mock_positions
        mock_db.transactions_table.list_recent_transactions.return_value = mock_transactions
        mock_db.bars_table.get_bars.side_effect = mock_get_bars

        response = client.get(
            f"/api/wallets/{wallet_uuid}/timeseries?start_timestamp={start_ts}&end_timestamp={end_ts}"
        )
        assert response.status_code == 200

        print(response)
        data = response.json()["data"]

        assert len(data) == len(timestamps)

        # Market value = holdings * price each day
        expected_values = [10 * price_map[ts][0]["close"] for ts in timestamps]
        actual_values = [dp["total_market_value"] for dp in data]

        assert actual_values == expected_values



def test_market_value_changes_with_holdings_constant_price():
    """Price constant; holdings change due to transactions."""
    wallet_uuid = "wallet_changing_holdings"
    mock_wallet = {"wallet_uuid": wallet_uuid, "cash": 1000.0}

    # Initial holdings (current state)
    mock_positions = [{"symbol": "AAPL", "qty": 10, "avg_cost": 150.0}]

    # Transactions (most recent first)
    mock_transactions = [
        {"timestamp": 1609632000, "symbol": "AAPL", "qty": -5, "price": 150.0},  # sell 5
        {"timestamp": 1609545600, "symbol": "AAPL", "qty": 10, "price": 150.0},  # buy 10
    ]

    # Constant price per share
    start_ts = 1609459200
    end_ts = 1609632000
    timestamps = generate_daily_timestamps(start_ts, end_ts)
    constant_price = 150
    price_map = {ts: [{"timestamp": ts, "close": constant_price}] for ts in timestamps}

    # Pre-computed expected quantities backward in time
    # Start from current holdings (10 shares) and reverse transactions
    expected_qtys = []
    qty = 10  # initial holdings
    tx_index = 0
    tx_sorted = sorted(mock_transactions, key=lambda x: x["timestamp"], reverse=True)

    for ts in timestamps:
        # Apply reversed transactions for this day
        while tx_index < len(tx_sorted) and ts < tx_sorted[tx_index]["timestamp"]:
            tx = tx_sorted[tx_index]
            if tx["qty"] > 0:
                qty -= tx["qty"]
            elif tx["qty"] < 0:
                qty += -tx["qty"]
            tx_index += 1
        expected_qtys.append(qty)

    def mock_get_bars(symbol, granularity, end_timestamp, limit):
        return price_map.get(end_timestamp, [])
    
    app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"


    with patch("backend.src.routes.wallets.stonks_database") as mock_db:
        mock_db.wallets_table.get_wallet_by_uuid.return_value = mock_wallet
        mock_db.wallets_table.list_positions.return_value = mock_positions
        mock_db.transactions_table.list_recent_transactions.return_value = mock_transactions
        mock_db.bars_table.get_bars.side_effect = mock_get_bars

        response = client.get(
            f"/api/wallets/{wallet_uuid}/timeseries?start_timestamp={start_ts}&end_timestamp={end_ts}"
        )
        assert response.status_code == 200
        data = response.json()["data"]

        assert len(data) == len(timestamps)

        # Market value = qty * constant price
        expected_values = [q * constant_price for q in expected_qtys]
        actual_values = [dp["total_market_value"] for dp in data]

        assert actual_values == expected_values


def test_market_value_changes_with_both_holdings_and_prices():
    """Both prices change and holdings change over time."""
    wallet_uuid = "wallet_both_change"
    mock_wallet = {"wallet_uuid": wallet_uuid, "cash": 1000.0}

    # Current holdings (now)
    mock_positions = [{"symbol": "AAPL", "qty": 10, "avg_cost": 150.0}]

    mock_transactions = [
        {"timestamp": 1609632000, "symbol": "AAPL", "qty": -5, "price": 150.0},  # sell 5
        {"timestamp": 1609545600, "symbol": "AAPL", "qty": 10, "price": 150.0},  # buy 10
    ]

    start_ts = 1609459200  # Jan 1 2021
    end_ts   = 1609632000  # Jan 3 2021

    timestamps = generate_daily_timestamps(start_ts, end_ts)

    daily_prices = [150, 175, 200]

    # But your price_map is keyed by reversed timestamps
    price_map = {
        ts: [{"timestamp": ts, "close": daily_prices[i]}]
        for i, ts in enumerate(reversed(timestamps))
    }

    def mock_get_bars(symbol, granularity, end_timestamp, limit):
        return price_map.get(end_timestamp, [])

    app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"

    with patch("backend.src.routes.wallets.stonks_database") as mock_db:
        mock_db.wallets_table.get_wallet_by_uuid.return_value = mock_wallet
        mock_db.wallets_table.list_positions.return_value = mock_positions
        mock_db.transactions_table.list_recent_transactions.return_value = mock_transactions
        mock_db.bars_table.get_bars.side_effect = mock_get_bars

        response = client.get(
            f"/api/wallets/{wallet_uuid}/timeseries?start_timestamp={start_ts}&end_timestamp={end_ts}"
        )

        assert response.status_code == 200
        data = response.json()["data"]
        assert len(data) == len(timestamps)

        expected_qtys = []
        qty = 10
        tx_sorted = sorted(mock_transactions, key=lambda x: x["timestamp"], reverse=True)
        tx_i = 0

        for ts in timestamps:
            while tx_i < len(tx_sorted) and ts < tx_sorted[tx_i]["timestamp"]:
                tx = tx_sorted[tx_i]
                if tx["qty"] > 0: #buy
                    qty -= tx["qty"]
                elif tx["qty"] < 0: #sell
                    qty += -tx["qty"]
                tx_i += 1
            expected_qtys.append(qty)

        # marketval = qty * price
        expected_values = [
            expected_qtys[i] * price_map[timestamps[i]][0]["close"]
            for i in range(len(timestamps))
        ]
        actual_values = [dp["total_market_value"] for dp in data]

        assert actual_values == expected_values


def test_edgecase_end_before_all_transactions():
    """end_timestamp is before all transactions; all future buys should unwind."""
    wallet_uuid = "wallet_end_before_tx"
    mock_wallet = {"wallet_uuid": wallet_uuid, "cash": 0.0}

    # Current holdings (now)
    mock_positions = [{"symbol": "AAPL", "qty": 10, "avg_cost": 100.0}]

    # A future buy (forward direction) that created these 10 shares
    mock_transactions = [
        {"timestamp": 200000, "symbol": "AAPL", "qty": 10, "price": 100.0}
    ]

    start_ts = 100000
    end_ts   = 150000     # before the transaction

    timestamps = generate_daily_timestamps(start_ts, end_ts)

    # constant dummy price for each day
    daily_prices = [100 for _ in timestamps]

    price_map = {
        ts: [{"timestamp": ts, "close": daily_prices[i]}]
        for i, ts in enumerate(reversed(timestamps))
    }

    def mock_get_bars(symbol, granularity, end_timestamp, limit):
        return price_map.get(end_timestamp, [])

    app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"

    with patch("backend.src.routes.wallets.stonks_database") as mock_db:
        mock_db.wallets_table.get_wallet_by_uuid.return_value = mock_wallet
        mock_db.wallets_table.list_positions.return_value = mock_positions
        mock_db.transactions_table.list_recent_transactions.return_value = mock_transactions
        mock_db.bars_table.get_bars.side_effect = mock_get_bars
        
        response = client.get(
            f"/api/wallets/{wallet_uuid}/timeseries?start_timestamp={start_ts}&end_timestamp={end_ts}"
        )
        assert response.status_code == 200
        data = response.json()["data"]

        assert len(data) == len(timestamps)

        # Expected: holdings rewind to 0 (because the buy happens after end_ts)
        expected_qtys = [0 for _ in timestamps]

        expected_values = [
            expected_qtys[i] * price_map[timestamps[i]][0]["close"]
            for i in range(len(timestamps))
        ]
        actual_values = [dp["total_market_value"] for dp in data]

        assert actual_values == expected_values



def test_edgecase_start_after_some_transactions():
    """Transactions before the start range must not be rewound."""
    wallet_uuid = "wallet_start_after_tx"
    mock_wallet = {"wallet_uuid": wallet_uuid, "cash": 0.0}

    # Current holdings
    mock_positions = [{"symbol": "AAPL", "qty": 10, "avg_cost": 100.0}]

    mock_transactions = [
        {"timestamp": 10, "symbol": "AAPL", "qty": 5, "price": 100.0},   # before range
        {"timestamp": 50, "symbol": "AAPL", "qty": 5, "price": 200.0},   # before range
        {"timestamp": 100, "symbol": "AAPL", "qty": 5, "price": 300.0},  # inside range
    ]

    start_ts = 60
    end_ts   = 120

    timestamps = generate_daily_timestamps(start_ts, end_ts)

    daily_prices = [200 for _ in timestamps]  # constant price

    price_map = {
        ts: [{"timestamp": ts, "close": daily_prices[i]}]
        for i, ts in enumerate(reversed(timestamps))
    }

    def mock_get_bars(symbol, granularity, end_timestamp, limit):
        return price_map.get(end_timestamp, [])

    app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"

    with patch("backend.src.routes.wallets.stonks_database") as mock_db:
        mock_db.wallets_table.get_wallet_by_uuid.return_value = mock_wallet
        mock_db.wallets_table.list_positions.return_value = mock_positions
        mock_db.transactions_table.list_recent_transactions.return_value = mock_transactions
        mock_db.bars_table.get_bars.side_effect = mock_get_bars
        
        response = client.get(
            f"/api/wallets/{wallet_uuid}/timeseries?start_timestamp={start_ts}&end_timestamp={end_ts}"
        )
        assert response.status_code == 200
        data = response.json()["data"]
        assert len(data) == len(timestamps)

        expected_qtys = []
        qty = 10
        tx_sorted = sorted(mock_transactions, key=lambda x: x["timestamp"], reverse=True)
        tx_i = 0

        for ts in timestamps:
            while tx_i < len(tx_sorted) and ts < tx_sorted[tx_i]["timestamp"]:
                tx = tx_sorted[tx_i]
                qty -= tx["qty"]  # all transactions are buys here
                tx_i += 1
            expected_qtys.append(qty)

        expected_values = [
            expected_qtys[i] * price_map[timestamps[i]][0]["close"]
            for i in range(len(timestamps))
        ]

        actual_values = [dp["total_market_value"] for dp in data]
        assert actual_values == expected_values



def test_edgecase_multiple_transactions_same_timestamp():
    """Transactions at the exact same timestamp should all be rewound."""
    wallet_uuid = "wallet_same_ts"
    mock_wallet = {"wallet_uuid": wallet_uuid, "cash": 0.0}

    mock_positions = [{"symbol": "AAPL", "qty": 20, "avg_cost": 100.0}]

    mock_transactions = [
        {"timestamp": 100, "symbol": "AAPL", "qty": 10, "price": 100.0},
        {"timestamp": 100, "symbol": "AAPL", "qty": 10, "price": 100.0},
    ]

    start_ts = 100
    end_ts   = 100

    timestamps = generate_daily_timestamps(start_ts, end_ts)

    daily_prices = [100]

    price_map = {
        ts: [{"timestamp": ts, "close": daily_prices[i]}]
        for i, ts in enumerate(reversed(timestamps))
    }

    def mock_get_bars(symbol, granularity, end_timestamp, limit):
        return price_map.get(end_timestamp, [])

    app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"

    with patch("backend.src.routes.wallets.stonks_database") as mock_db:
        mock_db.wallets_table.get_wallet_by_uuid.return_value = mock_wallet
        mock_db.wallets_table.list_positions.return_value = mock_positions
        mock_db.transactions_table.list_recent_transactions.return_value = mock_transactions
        mock_db.bars_table.get_bars.side_effect = mock_get_bars
        
        response = client.get(
            f"/api/wallets/{wallet_uuid}/timeseries?start_timestamp={start_ts}&end_timestamp={end_ts}"
        )
        assert response.status_code == 200
        data = response.json()["data"]
        assert len(data) == 1

        expected_values = [2000]

        actual_values = [dp["total_market_value"] for dp in data]
        assert actual_values == expected_values


def test_edgecase_position_removed_when_zero():
    """A position should disappear after unwinding all shares."""
    wallet_uuid = "wallet_remove_zero"
    mock_wallet = {"wallet_uuid": wallet_uuid, "cash": 0.0}

    mock_positions = [{"symbol": "AAPL", "qty": 10, "avg_cost": 100.0}]

    mock_transactions = [
        {"timestamp": 100, "symbol": "AAPL", "qty": 10, "price": 100.0}
    ]

    start_ts = 0
    end_ts   = 100

    timestamps = generate_daily_timestamps(start_ts, end_ts)

    daily_prices = [100 for _ in timestamps]

    price_map = {
        ts: [{"timestamp": ts, "close": daily_prices[i]}]
        for i, ts in enumerate(reversed(timestamps))
    }

    def mock_get_bars(symbol, granularity, end_timestamp, limit):
        return price_map.get(end_timestamp, [])

    app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"

    with patch("backend.src.routes.wallets.stonks_database") as mock_db:
        mock_db.wallets_table.get_wallet_by_uuid.return_value = mock_wallet
        mock_db.wallets_table.list_positions.return_value = mock_positions
        mock_db.transactions_table.list_recent_transactions.return_value = mock_transactions
        mock_db.bars_table.get_bars.side_effect = mock_get_bars
        
        response = client.get(
            f"/api/wallets/{wallet_uuid}/timeseries?start_timestamp={start_ts}&end_timestamp={end_ts}"
        )
        assert response.status_code == 200
        data = response.json()["data"]
        assert len(data) == len(timestamps)

        expected_qtys = []
        qty = 10
        tx_sorted = sorted(mock_transactions, key=lambda x: x["timestamp"], reverse=True)
        tx_i = 0

        for ts in timestamps:
            while tx_i < len(tx_sorted) and ts < tx_sorted[tx_i]["timestamp"]:
                tx = tx_sorted[tx_i]
                qty -= tx["qty"]
                tx_i += 1
            expected_qtys.append(qty)

        expected_values = [
            expected_qtys[i] * price_map[timestamps[i]][0]["close"]
            for i in range(len(timestamps))
        ]

        actual_values = [dp["total_market_value"] for dp in data]
        assert actual_values == expected_values


def test_edgecase_multiple_transactions_same_day_epoch():
    """Multiple transactions occurring within the same day must all be applied correctly."""

    wallet_uuid = "wallet_multi_same_day_epoch"
    mock_wallet = {"wallet_uuid": wallet_uuid, "cash": 0.0}

    mock_positions = [{"symbol": "AAPL", "qty": 20, "avg_cost": 100.0}]

    start_ts = 1609545600  # Jan 2 00:00:00
    end_ts   = 1609632000  # Jan 3 00:00:00

    # three transactions all during Jan 2:
    mock_transactions = [
        {"timestamp": start_ts + 1 * 3600, "symbol": "AAPL", "qty": 235,  "price": 100.0},   # 01:00 buy
        {"timestamp": start_ts + 5 * 3600, "symbol": "AAPL", "qty": -10, "price": 110.0},  # 05:00 sell
        {"timestamp": start_ts + 20 * 3600, "symbol": "AAPL", "qty": 7,  "price": 120.0},  # 20:00 buy
    ]

    timestamps = generate_daily_timestamps(start_ts, end_ts)
    assert timestamps == [end_ts, start_ts]  # sanity: 1-day range

    # Constant price for simplicity
    daily_prices = [100, 100]

    price_map = {
        ts: [{"timestamp": ts, "close": daily_prices[i]}]
        for i, ts in enumerate(reversed(timestamps))
    }

    def mock_get_bars(symbol, granularity, end_timestamp, limit):
        return price_map.get(end_timestamp, [])

    app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"

    with patch("backend.src.routes.wallets.stonks_database") as mock_db:
        mock_db.wallets_table.get_wallet_by_uuid.return_value = mock_wallet
        mock_db.wallets_table.list_positions.return_value = mock_positions
        mock_db.transactions_table.list_recent_transactions.return_value = mock_transactions
        mock_db.bars_table.get_bars.side_effect = mock_get_bars

        response = client.get(
            f"/api/wallets/{wallet_uuid}/timeseries?start_timestamp={start_ts}&end_timestamp={end_ts}"
        )

        assert response.status_code == 200
        data = response.json()["data"]
        assert len(data) == len(timestamps)

        expected_qtys = []
        qty = 20
        tx_sorted = sorted(mock_transactions, key=lambda x: x["timestamp"], reverse=True)
        tx_i = 0

        for ts in timestamps:
            while tx_i < len(tx_sorted) and ts < tx_sorted[tx_i]["timestamp"]:
                tx = tx_sorted[tx_i]
                if tx["qty"] > 0:
                    qty -= tx["qty"]  # undo buy
                else:
                    qty += -tx["qty"]  # undo sell
                tx_i += 1
            expected_qtys.append(qty)

        expected_values = [
            expected_qtys[i] * price_map[timestamps[i]][0]["close"]
            for i in range(len(timestamps))
        ]

        actual_values = [dp["total_market_value"] for dp in data]

        assert actual_values == expected_values
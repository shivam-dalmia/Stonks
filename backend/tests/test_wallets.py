# backend/tests/test_wallets.py

import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, MagicMock
from fastapi import HTTPException

from backend.src.main import app
from backend.src.routes._utils import verify_session_cookie_and_get_user_id
from backend.src.database.wallets import WalletsTable

client = TestClient(app)

class TestFetchUserWallets:
    
    def test_get_all_wallets_success(self):
        """Test successful retrieval of all user wallets"""
        mock_wallets = [
            {
                "wallet_uuid": "101",
                "name": "wallet_1", 
                "starting_cash": 1000.0,
                "cash": 6250.50,
                "total_market_value": 1738.00,
                "time_of_last_update": 1000200,
                "current_holdings": {"AAPL": {"qty": 150, "price": 175.50}},
                "user_sub": "user123"
            },
            {
                "wallet_uuid": "102",
                "name": "crypto_hodler",
                "starting_cash": 5000.0, 
                "cash": 21345.92,
                "total_market_value": 7210.55,
                "time_of_last_update": 1000500,
                "current_holdings": {"GOOGL": {"qty": 50, "price": 135.25}},
                "user_sub": "user123"
            }
        ]
        
        # Override the dependency function directly
        app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"
        
        with patch("backend.src.routes.wallets.stonks_database") as mock_db:
            mock_db.wallets_table.list_wallets.return_value = mock_wallets
            
            response = client.get("/wallets")
            
            assert response.status_code == 200
            wallets = response.json()
            assert len(wallets) == 2
            assert wallets[0]["wallet_uuid"] == "101"
            assert wallets[1]["wallet_uuid"] == "102"
        
        # Clean up
        app.dependency_overrides.clear()

    def test_get_specific_wallet_success(self):
        """Test successful retrieval of a specific wallet by ID"""
        mock_wallets = [
            {
                "wallet_uuid": "101",
                "name": "wallet_1",
                "starting_cash": 1000.0,
                "cash": 6250.50,
                "total_market_value": 1738.00,
                "time_of_last_update": 1000200,
                "current_holdings": {"AAPL": {"qty": 150, "price": 175.50}},
                "user_sub": "user123"
            },
            {
                "wallet_uuid": "102",
                "name": "crypto_hodler", 
                "starting_cash": 5000.0,
                "cash": 21345.92,
                "total_market_value": 7210.55,
                "time_of_last_update": 1000500,
                "current_holdings": {"GOOGL": {"qty": 50, "price": 135.25}},
                "user_sub": "user123"
            }
        ]
        
        # Override the dependency function directly
        app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"
        
        with patch("backend.src.routes.wallets.stonks_database") as mock_db:
            mock_db.wallets_table.list_wallets.return_value = mock_wallets
            
            response = client.get("/wallets?wallet_uuid=102")
            
            assert response.status_code == 200
            wallet = response.json()
            assert wallet["wallet_uuid"] == "102"
            assert wallet["name"] == "crypto_hodler"
        
        # Clean up
        app.dependency_overrides.clear()

    def test_wallet_not_found(self):
        """Test 404 when requesting non-existent wallet"""
        mock_wallets = [
            {
                "wallet_uuid": "101",
                "name": "wallet_1",
                "starting_cash": 1000.0,
                "cash": 6250.50,
                "total_market_value": 1738.00,
                "time_of_last_update": 1000200,
                "current_holdings": {},
                "user_sub": "user123"
            }
        ]
        
        # Override the dependency function directly
        app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"
        
        with patch("backend.src.routes.wallets.stonks_database") as mock_db:
            mock_db.wallets_table.list_wallets.return_value = mock_wallets
            
            response = client.get("/wallets?wallet_uuid=999")
            
            assert response.status_code == 404
            assert response.json()["detail"] == "Wallet not found"
        
        # Clean up
        app.dependency_overrides.clear()

    def test_no_wallets_found(self):
        """Test when user has no wallets"""
        # Override the dependency function directly
        app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"
        
        with patch("backend.src.routes.wallets.stonks_database") as mock_db:
            mock_db.wallets_table.list_wallets.return_value = []
            
            response = client.get("/wallets")
            
            assert response.status_code == 200
            wallets = response.json()
            assert wallets == []
        
        # Clean up
        app.dependency_overrides.clear()

    def test_authentication_failure(self):
        """Test 401 when not authenticated"""
        # Override the dependency to raise an exception
        def raise_auth_error():
            raise HTTPException(status_code=401, detail="Not authenticated")
        
        app.dependency_overrides[verify_session_cookie_and_get_user_id] = raise_auth_error
        
        response = client.get("/wallets")
        
        assert response.status_code == 401
        
        # Clean up
        app.dependency_overrides.clear()

    def test_database_error(self):
        """Test handling of database errors"""
        # Override the dependency function directly
        app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"
        
        with patch("backend.src.routes.wallets.stonks_database") as mock_db:
            mock_db.wallets_table.list_wallets.side_effect = Exception("Database connection failed")
            
            response = client.get("/wallets")
            
            # Should return 500 or handle gracefully
            assert response.status_code == 500
        
        # Clean up
        app.dependency_overrides.clear()

    def test_invalid_wallet_uuid_type(self):
        """Test with invalid wallet_uuid parameter type"""
        # Override the dependency function directly
        app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"

        response = client.get("/wallets?wallet_uuid=not_a_number")

        # Should return 404 since wallet_uuid is a string and not found
        assert response.status_code == 404
        assert response.json()["detail"] == "Wallet not found"

        # Clean up
        app.dependency_overrides.clear()

    ### Tests for create_user_wallet (POST /wallets) ###
    def test_create_wallet_success(self):
        """Test successful wallet creation"""
        app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"
        wallet_data = {"name": "new_wallet", "starting_cash": 1000.0}
        mock_wallet = {
            "wallet_uuid": "abc123",
            "name": "new_wallet",
            "starting_cash": 1000.0,
            "cash": 1000.0,
            "total_market_value": 0.0,
            "time_of_last_update": 123456,
            "current_holdings": {},
            "user_sub": "user123"
        }
        with patch("backend.src.routes.wallets.stonks_database") as mock_db:
            mock_db.wallets_table.create_wallet.return_value = None
            mock_db.wallets_table.get_wallet_by_uuid.return_value = mock_wallet
            response = client.post("/wallets", json=wallet_data)
            assert response.status_code == 200
            data = response.json()
            assert data["name"] == "new_wallet"
            assert data["starting_cash"] == 1000.0
        app.dependency_overrides.clear()

    def test_create_wallet_invalid_input(self):
        """Test wallet creation with invalid input (negative starting_cash)"""
        app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"
        wallet_data = {"name": "bad_wallet", "starting_cash": -100.0}
        with patch("backend.src.routes.wallets.stonks_database") as mock_db:
            mock_db.wallets_table.create_wallet.side_effect = Exception("Invalid input")
            response = client.post("/wallets", json=wallet_data)
            assert response.status_code == 400
        app.dependency_overrides.clear()

    def test_create_wallet_auth_failure(self):
        """Test wallet creation with authentication failure"""
        def raise_auth_error():
            raise HTTPException(status_code=401, detail="Not authenticated")
        app.dependency_overrides[verify_session_cookie_and_get_user_id] = raise_auth_error
        wallet_data = {"name": "wallet", "starting_cash": 100.0}
        response = client.post("/wallets", json=wallet_data)
        assert response.status_code == 401
        app.dependency_overrides.clear()

    def test_create_wallet_duplicate_name(self):
        """Test wallet creation with duplicate name (conflict)"""
        app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"
        wallet_data = {"name": "existing_wallet", "starting_cash": 100.0}
        with patch("backend.src.routes.wallets.stonks_database") as mock_db:
            mock_db.wallets_table.create_wallet.side_effect = Exception("A wallet with the same name already exists for this user.")
            response = client.post("/wallets", json=wallet_data)
            assert response.status_code == 409
        app.dependency_overrides.clear()

    def test_create_wallet_internal_error(self):
        """Test wallet creation with database/internal error"""
        app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"
        wallet_data = {"name": "wallet", "starting_cash": 100.0}
        with patch("backend.src.routes.wallets.stonks_database") as mock_db:
            mock_db.wallets_table.create_wallet.return_value = None
            mock_db.wallets_table.get_wallet_by_uuid.return_value = None
            response = client.post("/wallets", json=wallet_data)
            assert response.status_code == 500
        app.dependency_overrides.clear()

### Tests for update_wallet_with_transaction ###

def make_wallet(user_sub, cash, total_market_value, current_holdings):
    return {
        "user_sub": user_sub,
        "cash": cash,
        "total_market_value": total_market_value,
        "current_holdings": current_holdings
    }

class DummyTable:
    def direct_row(self, key):
        return MagicMock(set_cell=MagicMock(), commit=MagicMock())
    def exists(self):
        return True

def test_update_wallet_with_transaction_buy(monkeypatch):
    db_instance = MagicMock()
    db_instance.table.return_value = DummyTable()
    wallets = WalletsTable(db_instance)
    wallet_uuid = "w123"
    user_sub = "u456"
    symbol = "AAPL"
    qty = 10
    price = 150.0
    initial_wallet = make_wallet(user_sub, 2000.0, 0.0, {})
    monkeypatch.setattr(wallets, "get_wallet_by_uuid", lambda uuid: initial_wallet)
    cash, total_market_value, current_holdings = wallets.update_wallet_with_transaction(wallet_uuid, symbol, qty, price)
    assert symbol in current_holdings
    assert current_holdings[symbol]["qty"] == qty
    assert current_holdings[symbol]["price"] == price

def test_update_wallet_with_transaction_sell(monkeypatch):
    db_instance = MagicMock()
    db_instance.table.return_value = DummyTable()
    wallets = WalletsTable(db_instance)
    wallet_uuid = "w123"
    user_sub = "u456"
    symbol = "AAPL"
    qty = -5
    price = 150.0
    initial_wallet = make_wallet(user_sub, 2000.0, 1500.0, {symbol: {"qty": 10, "price": 150.0}})
    monkeypatch.setattr(wallets, "get_wallet_by_uuid", lambda uuid: initial_wallet)
    cash, total_market_value, current_holdings = wallets.update_wallet_with_transaction(wallet_uuid, symbol, qty, price)
    assert symbol in current_holdings
    assert current_holdings[symbol]["qty"] == 5
    assert current_holdings[symbol]["price"] == price

def test_update_wallet_with_transaction_remove(monkeypatch):
    db_instance = MagicMock()
    db_instance.table.return_value = DummyTable()
    wallets = WalletsTable(db_instance)
    wallet_uuid = "w123"
    user_sub = "u456"
    symbol = "AAPL"
    qty = -10
    price = 150.0
    initial_wallet = make_wallet(user_sub, 2000.0, 1500.0, {symbol: {"qty": 10, "price": 150.0}})
    monkeypatch.setattr(wallets, "get_wallet_by_uuid", lambda uuid: initial_wallet)
    result = wallets.update_wallet_with_transaction(wallet_uuid, symbol, qty, price)
    assert symbol not in result

def test_update_wallet_with_transaction_wallet_not_found():
    db_instance = MagicMock()
    db_instance.table.return_value = DummyTable()
    wallets = WalletsTable(db_instance)
    wallet_uuid = "w123"
    symbol = "AAPL"
    qty = 10
    price = 150.0
    wallets.get_wallet_by_uuid = MagicMock(return_value=None)
    with pytest.raises(ValueError):
        wallets.update_wallet_with_transaction(wallet_uuid, symbol, qty, price)

# --- Direct unit tests for WalletsTable.list_wallets and get_wallet_by_uuid ---

def test_list_wallets_returns_wallets():
    mock_table = MagicMock()
    mock_row = MagicMock()
    mock_row.cells = {"wallet_data": {b"wallet_uuid": [MagicMock(value=b"w1")], b"name": [MagicMock(value=b"Test Wallet")], b"starting_cash": [MagicMock(value=b"1000")], b"cash": [MagicMock(value=b"900")], b"total_market_value": [MagicMock(value=b"100")], b"time_of_last_update": [MagicMock(value=b"1234567890")], b"created_timestamp": [MagicMock(value=b"2023-01-01T00:00:00Z")], b"current_holdings": [MagicMock(value=b"{}")],}}
    mock_table.read_rows.return_value = [mock_row]
    db_instance = MagicMock()
    db_instance.table.return_value = mock_table
    wallets_table = WalletsTable(db_instance)
    result = wallets_table.list_wallets("user123")
    assert isinstance(result, list)
    assert result[0]["wallet_uuid"] == "w1"
    assert result[0]["name"] == "Test Wallet"

def test_get_wallet_by_uuid_found():
    mock_table = MagicMock()
    # Mock lookup row
    mock_lookup_row = MagicMock()
    mock_lookup_row.cells = {"lookup_data": {b"user_sub": [MagicMock(value=b"user123")]}}
    # Mock wallet row
    mock_wallet_row = MagicMock()
    mock_wallet_row.cells = {"wallet_data": {b"wallet_uuid": [MagicMock(value=b"w1")], b"name": [MagicMock(value=b"Test Wallet")], b"starting_cash": [MagicMock(value=b"1000")], b"cash": [MagicMock(value=b"900")], b"total_market_value": [MagicMock(value=b"100")], b"time_of_last_update": [MagicMock(value=b"1234567890")], b"created_timestamp": [MagicMock(value=b"2023-01-01T00:00:00Z")], b"current_holdings": [MagicMock(value=b"{}")],}}
    mock_table.read_row.side_effect = [mock_lookup_row, mock_wallet_row]
    db_instance = MagicMock()
    db_instance.table.return_value = mock_table
    wallets_table = WalletsTable(db_instance)
    result = wallets_table.get_wallet_by_uuid("w1")
    assert result["wallet_uuid"] == "w1"
    assert result["user_sub"] == "user123"

def test_get_wallet_by_uuid_not_found():
    mock_table = MagicMock()
    mock_table.read_row.return_value = None
    db_instance = MagicMock()
    db_instance.table.return_value = mock_table
    wallets_table = WalletsTable(db_instance)
    result = wallets_table.get_wallet_by_uuid("w1")
    assert result is None

class TestRenameUserWallet:
    def setup_method(self):
        app.dependency_overrides[verify_session_cookie_and_get_user_id] = lambda: "user123"

    def teardown_method(self):
        app.dependency_overrides.clear()

    def test_rename_wallet_success(self):
        """Test successful wallet rename using wallet_uuid"""
        mock_wallets = [
            {
                "wallet_uuid": "abc123",
                "name": "old_name",
                "starting_cash": 1000.0,
                "cash": 1000.0,
                "total_market_value": 0.0,
                "time_of_last_update": 123456,
                "current_holdings": {},
                "user_sub": "user123"
            }
        ]
        updated_wallet = mock_wallets[0].copy()
        updated_wallet["name"] = "new_name"

        with patch("backend.src.routes.wallets.stonks_database") as mock_db:
            mock_db.wallets_table.list_wallets.return_value = mock_wallets
            mock_db.wallets_table.get_wallet_by_uuid.return_value = updated_wallet
            mock_db.wallets_table.table.direct_row.return_value = MagicMock(set_cell=MagicMock(), commit=MagicMock())
            payload = {"wallet_uuid": "abc123", "new_name": "new_name"}
            response = client.put("/wallets", json=payload)
            assert response.status_code == 200
            assert response.json()["name"] == "new_name"

    def test_rename_wallet_not_found(self):
        """Test renaming a wallet that does not exist for the user"""
        with patch("backend.src.routes.wallets.stonks_database") as mock_db:
            mock_db.wallets_table.list_wallets.return_value = []
            payload = {"wallet_uuid": "notfound", "new_name": "new_name"}
            response = client.put("/wallets", json=payload)
            assert response.status_code == 404
            assert response.json()["detail"] == "No wallet with that UUID exists"

    def test_rename_wallet_internal_error(self):
        """Test internal error during wallet rename"""
        mock_wallets = [
            {
                "wallet_uuid": "abc123",
                "name": "old_name",
                "starting_cash": 1000.0,
                "cash": 1000.0,
                "total_market_value": 0.0,
                "time_of_last_update": 123456,
                "current_holdings": {},
                "user_sub": "user123"
            }
        ]
        with patch("backend.src.routes.wallets.stonks_database") as mock_db:
            mock_db.wallets_table.list_wallets.return_value = mock_wallets
            mock_db.wallets_table.table.direct_row.side_effect = Exception("DB error")
            payload = {"wallet_uuid": "abc123", "new_name": "new_name"}
            response = client.put("/wallets", json=payload)
            assert response.status_code == 500
            assert "Failed to rename wallet" in response.json()["detail"]


# Cache Module

This directory contains in-memory caching utilities for the backend, focused on storing time-series market data and managing user sessions.

## Files

- `data_cache.py`: Implements the `DataCache` class for storing OHLCV (Open, High, Low, Close, Volume) data per symbol. Supports efficient range queries and cache management.
- `sessions.py`: Implements the `SessionMapper` class for mapping session IDs to user IDs, providing basic session management (CRUD operations).
- `__init__.py`: Exposes the main cache classes and creates default cache instances for day, week, and month OHLCV data, as well as the session cache.

## Usage

### DataCache
- Store and retrieve OHLCV data for any symbol.
- Efficiently query data by time range using binary search.
- Example:
  ```python
  from .data_cache import DataCache
  cache = DataCache()
  cache.setup_data_cache('AAPL', data)
  bars = cache.get_range('AAPL', start_time, end_time)
  ```

### SessionMapper
- Map session IDs to user IDs for session management.
- Example:
  ```python
  from .sessions import SessionMapper
  sessions = SessionMapper()
  sessions.map_session(session_id, user_id)
  user = sessions.get_user_id(session_id)
  ```

## Notes
- All caches are in-memory and not persistent.
- Designed for fast access and range queries; not suitable for large-scale production use without external storage.

from .data_cache import DataCache
from .sessions import SessionMapper

### Create the Caches ###

# Session Table
session_cache = SessionMapper()

# OHLCV Stores
day_cache = DataCache()

# We are just cacheing the day (last minute changes)
# week_cache = DataCache()
# month_cache = DataCache()

"""
Global StockClient singleton instance for accessing Alpaca API.
"""

from .StockClient.stockclient import StockClient

# Initialize a global StockClient instance
try:
    stock_client = StockClient()
except Exception as e:
    # If initialization fails (e.g., missing API keys), set to None
    # Functions using it should handle this gracefully
    import logging

    logger = logging.getLogger(__name__)
    logger.warning(f"Failed to initialize StockClient: {e}")
    stock_client = None

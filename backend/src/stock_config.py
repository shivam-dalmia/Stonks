"""
Application configuration and constants.
"""

# Tracked stock symbols
# Example tickers, change later
TRACKED_SYMBOLS = [
    "AAPL",
    "GOOGL",
    "MSFT",
    "AMZN",
    "TSLA",
    "META",
    "NVDA",
    "JPM",
    "V",
    "JNJ",
    "WMT",
    "PG",
    "MA",
    "UNH",
    "HD",
    "DIS",
    "BAC",
    "ADBE",
    "CRM",
    "NFLX",
    "CSCO",
    "INTC",
    "PFE",
    "KO",
    "PEP",
    "ABBV",
    "TMO",
    "NKE",
    "COST",
    "MRK",
]


def get_tracked_symbols() -> list[str]:
    return TRACKED_SYMBOLS.copy()

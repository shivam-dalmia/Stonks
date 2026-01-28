import pytz

UTC_TZ = pytz.UTC


def timestamp_at_bar_close(open_dt, seconds_to_close):
    close_dt = open_dt if open_dt.tzinfo else UTC_TZ.localize(open_dt)
    return int(close_dt.astimezone(UTC_TZ).timestamp()) + seconds_to_close


def convert_alpaca_bars_to_db_format(
    bars_by_symbol, seconds_to_close=None, date_to_close_mapping=None
):
    """
    Convert Alpaca bars to database format. Aligns bars to end of the close timestamp.
    date_to_close_mapping: Dict mapping dates to close datetimes for day bars
    """
    result = {}
    for symbol, bars_list in bars_by_symbol.items():
        rows = []
        for bar in bars_list:
            if date_to_close_mapping is not None:
                bar_date = bar.timestamp.date()
                if bar_date in date_to_close_mapping:
                    close_ts = int(
                        date_to_close_mapping[bar_date].astimezone(UTC_TZ).timestamp()
                    )
                else:
                    continue
            else:
                close_ts = timestamp_at_bar_close(bar.timestamp, seconds_to_close)

            rows.append(
                {
                    "timestamp": close_ts,
                    "open": float(bar.open),
                    "high": float(bar.high),
                    "low": float(bar.low),
                    "close": float(bar.close),
                    "volume": int(bar.volume),
                }
            )

        if rows:
            result[symbol] = rows

    return result

"""
Simple manual test helper to create a wallet.
- Pass cookies via flags or type them interactively.
- Example:
    python create_wallet.py --session-id <session_id> --session-cookie <session> --name "Demo" --starting-cash 5000
"""

import argparse
import sys
from typing import Dict, Optional

import requests


def prompt_if_missing(value: Optional[str], label: str, allow_empty: bool = False) -> Optional[str]:
    if value:
        return value
    entered = input(f"{label}: ").strip()
    if not entered and not allow_empty:
        raise SystemExit(f"{label} is required")
    return entered or None


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a wallet via the backend API.")
    parser.add_argument("--base-url", default="http://localhost:8000", help="Backend base URL")
    parser.add_argument("--session-id", help="session_id cookie value")
    parser.add_argument("--session-cookie", help="session cookie value (optional)")
    parser.add_argument("--name", help="Wallet name")
    parser.add_argument("--starting-cash", type=float, dest="starting_cash", help="Starting cash (float)")
    args = parser.parse_args()

    session_id = prompt_if_missing(args.session_id, "session_id cookie")
    session_cookie = prompt_if_missing(args.session_cookie, "session cookie (press Enter to skip)", allow_empty=True)
    name = prompt_if_missing(args.name, "Wallet name")

    starting_cash = args.starting_cash
    if starting_cash is None:
        try:
            starting_cash = float(prompt_if_missing(None, "Starting cash (number)"))
        except ValueError:
            raise SystemExit("Starting cash must be a number")

    payload = {"name": name, "starting_cash": starting_cash}
    cookies: Dict[str, str] = {"session_id": session_id}
    if session_cookie:
        cookies["session"] = session_cookie

    url = args.base_url.rstrip("/") + "/wallets"
    try:
        res = requests.post(url, json=payload, cookies=cookies)
    except Exception as exc:  # network or DNS issues
        print(f"Request failed: {exc}", file=sys.stderr)
        sys.exit(1)

    print(f"Status: {res.status_code}")
    try:
        data = res.json()
    except Exception:
        data = res.text
    print("Response:", data)

    if isinstance(data, dict) and data.get("wallet_uuid"):
        print(f"Created wallet_uuid: {data['wallet_uuid']}")


if __name__ == "__main__":
    main()

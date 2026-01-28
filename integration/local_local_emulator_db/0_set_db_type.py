#!/usr/bin/env python3
import argparse
import pathlib
import re
import sys

DB_LINE = re.compile(
    r'^(?P<prefix>\s*DB_TYPE\s*=\s*)(?P<q>["\']?)(?P<val>[^"\';#\s]+)(?P=q)'
    r'(?P<ws>\s*)(?P<cmt>\#.*)?$',
    re.MULTILINE
)

def update_db_type(env_path: pathlib.Path, target: str) -> None:
    if target not in {"emulator", "real"}:
        raise ValueError("target must be 'emulator' or 'real'")
    if not env_path.exists():
        raise FileNotFoundError(f"missing file: {env_path}")

    text = env_path.read_text(encoding="utf-8")

    def _repl(m: re.Match) -> str:
        prefix = m.group("prefix")
        q = m.group("q") or ""
        ws = m.group("ws") or ""
        cmt = m.group("cmt") or ""
        return f"{prefix}{q}{target}{q}{ws}{cmt}"

    if DB_LINE.search(text) is None:
        if not text.endswith(("\n", "\r")):
            text += "\n"
        text += f'DB_TYPE="{target}"\n'
        new_text = text
    else:
        new_text = DB_LINE.sub(_repl, text, count=1)

    tmp = env_path.with_suffix(env_path.suffix + ".tmp")
    tmp.write_text(new_text, encoding="utf-8")
    tmp.replace(env_path)

def main():
    p = argparse.ArgumentParser(description="Set DB_TYPE in a .env file without creating backups.")
    p.add_argument("target", choices=["emulator", "real"], help="desired DB_TYPE")
    p.add_argument("-f", "--file", default=".env", help="path to .env (default: ./.env)")
    args = p.parse_args()

    try:
        update_db_type(pathlib.Path(args.file), args.target)
        print(f"Set DB_TYPE to '{args.target}' in {args.file}")
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()

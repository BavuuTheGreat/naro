import base64
import binascii
import os
import re
import sys


def namespace(v: str) -> str:
    if not re.fullmatch(r"[a-z_][a-z0-9_]*", v):
        raise SystemExit(f"invalid namespace {v!r}")
    return v


def field_key() -> bytes:
    try:
        key = base64.b64decode(os.environ.get("NARO_FIELD_KEY", ""), validate=True)
    except binascii.Error:
        key = b""
    if len(key) != 32:
        print("NARO_FIELD_KEY must be set to base64 of exactly 32 bytes", file=sys.stderr)
        raise SystemExit(2)
    return key

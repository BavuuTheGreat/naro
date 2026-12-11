import base64
import os

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

PREFIX = "enc:v1:"


def _check_key(key: bytes) -> None:
    if len(key) != 32:
        raise ValueError("field key must be 32 bytes (AES-256)")


def encrypt_with_nonce(key: bytes, nonce: bytes, object_type: str, prop: str, plaintext: str) -> str:
    """Test-only: fixed nonce for vectors. Never reuse a nonce with one key."""
    _check_key(key)
    if len(nonce) != 12:
        raise ValueError("nonce must be 12 bytes")
    ct = AESGCM(key).encrypt(nonce, plaintext.encode("utf-8"), f"{object_type}:{prop}".encode())
    return PREFIX + base64.b64encode(nonce + ct).decode()


def encrypt(key: bytes, object_type: str, prop: str, plaintext: str) -> str:
    return encrypt_with_nonce(key, os.urandom(12), object_type, prop, plaintext)


def decrypt(key: bytes, object_type: str, prop: str, token: str) -> str:
    _check_key(key)
    if not token.startswith(PREFIX):
        raise ValueError("not an enc:v1 token")
    raw = base64.b64decode(token[len(PREFIX):])
    return AESGCM(key).decrypt(raw[:12], raw[12:], f"{object_type}:{prop}".encode()).decode("utf-8")

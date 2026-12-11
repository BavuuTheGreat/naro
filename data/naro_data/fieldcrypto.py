import base64
import os

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

PREFIX = "enc:v1:"


def encrypt_with_nonce(key: bytes, nonce: bytes, object_type: str, prop: str, plaintext: str) -> str:
    """Test-only: fixed nonce for vectors. Never reuse a nonce with one key."""
    ct = AESGCM(key).encrypt(nonce, plaintext.encode("utf-8"), f"{object_type}:{prop}".encode())
    return PREFIX + base64.b64encode(nonce + ct).decode()


def encrypt(key: bytes, object_type: str, prop: str, plaintext: str) -> str:
    return encrypt_with_nonce(key, os.urandom(12), object_type, prop, plaintext)


def decrypt(key: bytes, object_type: str, prop: str, token: str) -> str:
    if not token.startswith(PREFIX):
        raise ValueError("not an enc:v1 token")
    raw = base64.b64decode(token[len(PREFIX):])
    return AESGCM(key).decrypt(raw[:12], raw[12:], f"{object_type}:{prop}".encode()).decode("utf-8")

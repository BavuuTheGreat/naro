import base64
import json
from pathlib import Path

import pytest
from cryptography.exceptions import InvalidTag

from naro_data.fieldcrypto import decrypt, encrypt, encrypt_with_nonce

VECTORS = json.loads((Path(__file__).resolve().parents[2] / "ontology" / "testvectors" / "field-crypto.json").read_text(encoding="utf-8"))["vectors"]
KEY = bytes(range(32))


def test_cyrillic_roundtrip():
    t = encrypt(KEY, "Worker", "fullName", "Батбаяр Дорж")
    assert t.startswith("enc:v1:") and decrypt(KEY, "Worker", "fullName", t) == "Батбаяр Дорж"
    assert encrypt(KEY, "Worker", "fullName", "x") != encrypt(KEY, "Worker", "fullName", "x")  # random nonce


def test_crypto_vectors():
    assert len(VECTORS) == 3 and any(any("а" <= c <= "я" or "А" <= c <= "Я" for c in v["plaintext"]) for v in VECTORS)
    for v in VECTORS:
        key = base64.b64decode(v["key_b64"])
        assert decrypt(key, v["object_type"], v["prop"], v["token"]) == v["plaintext"]
        assert encrypt_with_nonce(key, base64.b64decode(v["nonce_b64"]), v["object_type"], v["prop"], v["plaintext"]) == v["token"]


def test_crypto_aad_binding():
    t = encrypt(KEY, "Worker", "phone", "99112233")
    with pytest.raises(InvalidTag):
        decrypt(KEY, "Worker", "fullName", t)
    with pytest.raises(InvalidTag):
        decrypt(KEY, "Contractor", "phone", t)


@pytest.mark.parametrize("n", [0, 16, 24, 31, 33])
def test_key_length_enforced(n):
    with pytest.raises(ValueError):
        encrypt(bytes(n), "Worker", "phone", "x")
    good = encrypt(KEY, "Worker", "phone", "x")
    with pytest.raises(ValueError):
        decrypt(bytes(n), "Worker", "phone", good)


def test_nonce_length_enforced():
    with pytest.raises(ValueError):
        encrypt_with_nonce(KEY, bytes(8), "Worker", "phone", "x")

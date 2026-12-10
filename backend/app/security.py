import os
import struct
import hashlib
from datetime import datetime, timedelta, timezone
from typing import Optional, Iterator

import jwt
from argon2 import PasswordHasher
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.config import settings

# ---------------- Passwords (Argon2id) ----------------
_ph = PasswordHasher()
_DUMMY_HASH = _ph.hash("dummy-password-for-timing")


def hash_password(p: str) -> str:
    return _ph.hash(p)


def verify_password(p: str, hashed: str) -> bool:
    try:
        return _ph.verify(hashed, p)
    except Exception:
        return False


def burn_password_time(p: str) -> None:
    """Spend the same time as a real check so unknown usernames can't be detected by timing."""
    verify_password(p, _DUMMY_HASH)


# ---------------- JWT ----------------
def create_access_token(subject: str, role: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": subject,
        "role": role,
        "iat": now,
        "exp": now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except jwt.PyJWTError:
        return None


# ---------------- Hashing ----------------
def sha256_file(path: str, block_size: int = 1024 * 1024) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(block_size), b""):
            h.update(block)
    return h.hexdigest()


# ---------------- AES-256-GCM at rest (segmented, streaming) ----------------
# File layout:  MAGIC | segment | segment | ...
# Segment:      last_flag(1) | ct_len(4, big-endian) | nonce(12) | ciphertext+tag
# AAD of each segment = segment_index(8) + last_flag(1), so segments can't be
# reordered, dropped, or truncated without the tag check failing.
MAGIC = b"SSE1"
SEGMENT = 1024 * 1024


class DecryptionError(Exception):
    pass


def _key() -> bytes:
    return bytes.fromhex(settings.AES_KEY_HEX)


def _write_segment(out, aes: AESGCM, data: bytes, index: int, last: bool) -> None:
    flag = 1 if last else 0
    nonce = os.urandom(12)
    ct = aes.encrypt(nonce, data, struct.pack(">QB", index, flag))
    out.write(struct.pack(">BI", flag, len(ct)))
    out.write(nonce)
    out.write(ct)


def encrypt_file(src_path: str, dst_path: str) -> None:
    aes = AESGCM(_key())
    with open(src_path, "rb") as src, open(dst_path, "wb") as dst:
        dst.write(MAGIC)
        cur = src.read(SEGMENT)
        index = 0
        while True:
            nxt = src.read(SEGMENT)
            last = not nxt
            _write_segment(dst, aes, cur, index, last)
            if last:
                break
            cur, index = nxt, index + 1


def decrypt_stream(path: str) -> Iterator[bytes]:
    """Yield plaintext segment by segment. Raises DecryptionError on tampering/truncation."""
    aes = AESGCM(_key())
    with open(path, "rb") as f:
        if f.read(len(MAGIC)) != MAGIC:
            raise DecryptionError("bad file header")
        index = 0
        while True:
            head = f.read(5)
            if not head:
                raise DecryptionError("file truncated")
            if len(head) < 5:
                raise DecryptionError("corrupt segment header")
            flag, ct_len = struct.unpack(">BI", head)
            nonce = f.read(12)
            ct = f.read(ct_len)
            if len(nonce) != 12 or len(ct) != ct_len:
                raise DecryptionError("file truncated")
            try:
                yield aes.decrypt(nonce, ct, struct.pack(">QB", index, flag))
            except Exception:
                raise DecryptionError("authentication failed")
            if flag == 1:
                return
            index += 1


# ---------------- Filenames ----------------
def safe_filename(name: str) -> str:
    name = os.path.basename((name or "").replace("\\", "/"))
    keep = "-_. ()[]"
    cleaned = "".join(c for c in name if c.isalnum() or c in keep).strip().lstrip(".")
    return cleaned[:200] or "file"
  
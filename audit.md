# SecureShare — Ownership Workload Implementation Audit

> Security implementation and data management

**Overall: 8 / 8 tasks implemented** ✅

---

## ✅ 1. Design SQLite Database Schema

**Status: Fully implemented**

Defined in [`models.py`](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/models.py) using SQLAlchemy ORM. Tables:

| Table | Purpose |
|-------|---------|
| `users` | Stores credentials, role, active flag |
| `files` | File metadata, sha256, soft-delete flag |
| `shares` | Per-file access grants between users |
| `transfers` | Audit log of all actions |
| `upload_sessions` | Resumable chunked upload state |

Engine wired in [`database.py`](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/database.py#L1-L10) — auto-creates tables on startup via `Base.metadata.create_all(bind=engine)` in `main.py`.

---

## ✅ 2. User Registration and Login Backend

**Status: Fully implemented**

Both endpoints live in [`routers/auth.py`](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/routers/auth.py):

- **`POST /auth/register`** ([L27–L38](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/routers/auth.py#L27-L38)) — validates uniqueness of username/email, hashes password, writes to DB, logs the event.
- **`POST /auth/login`** ([L41–L60](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/routers/auth.py#L41-L60)) — rate-limits brute-force (5 failures / 5 min), verifies password, returns JWT token.
- **`GET /auth/me`** ([L63–L65](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/routers/auth.py#L63-L65)) — returns current user info.

---

## ✅ 3. Password Hashing using Argon2id

**Status: Fully implemented**

In [`security.py`](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/security.py#L13-L31):

```python
from argon2 import PasswordHasher
_ph = PasswordHasher()         # uses Argon2id by default

def hash_password(p: str) -> str:
    return _ph.hash(p)

def verify_password(p: str, hashed: str) -> bool:
    ...
```

- Uses the `argon2-cffi` library which defaults to **Argon2id** variant.
- `burn_password_time()` ([L29–L31](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/security.py#L29-L31)) performs a dummy verify against an unknown username to prevent **timing-based user enumeration**.

---

## ✅ 4. Authentication and Authorization

**Status: Fully implemented**

Two-layer system:

**JWT issuance** in [`security.py`](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/security.py#L35-L50) — tokens embed `sub` (user ID), `role`, `iat`, `exp`.

**Token validation** in [`deps.py`](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/deps.py#L11-L24):
- Extracts Bearer token from `Authorization` header.
- Decodes/verifies JWT signature and expiry.
- **Re-fetches user from DB on every request** — so disabling an account takes effect immediately without waiting for token expiry.

---

## ✅ 5. Role-Based Access Control (RBAC)

**Status: Fully implemented**

Two roles: `"user"` and `"admin"` stored in `users.role`.

| Guard | Location | Protects |
|-------|----------|---------|
| `get_current_user` | [`deps.py` L11](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/deps.py#L11) | All authenticated endpoints |
| `require_admin` | [`deps.py` L27](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/deps.py#L27-L29) | All `/admin/*` endpoints |
| Owner check | [`files.py` L231](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/routers/files.py#L231) | Delete: only owner or admin |
| Share access | [`files.py` L28–L32](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/routers/files.py#L28-L32) | Download: owner or explicitly shared |

Admin can: list all users, enable/disable accounts, change roles, view all transfer logs.

---

## ✅ 6. Configure HTTPS and TLS Certificates

**Status: Fully implemented**

Two parts:

**Certificate generation** — [`scripts/gen_certs.ps1`](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/scripts/gen_certs.ps1):
- Creates a local private CA (4096-bit RSA).
- Signs a server cert with SAN entries for hostname + all LAN IPs.
- Outputs `certs/ca.crt`, `certs/server.crt`, `certs/server.key`.

**TLS runtime** — [`run.py`](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/run.py#L5-L10):
```python
tls = bool(settings.TLS_CERTFILE and settings.TLS_KEYFILE)
port = 8443 if tls else 8000
# passes ssl_certfile / ssl_keyfile to uvicorn
```
Configured via `TLS_CERTFILE` / `TLS_KEYFILE` in `.env`.

> [!NOTE]
> The README documents that SHA-256 integrity checks in the browser only work over HTTPS or localhost (browser security restriction).

---

## ✅ 7. SHA-256 Integrity / Checksum Verification

**Status: Fully implemented**

Three integration points:

| Where | What |
|-------|------|
| [`security.py` L54–L59](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/security.py#L54-L59) | `sha256_file()` — streams file through SHA-256, 1 MB at a time |
| [`files.py` L72](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/routers/files.py#L72) | Hash computed **before** encryption on every upload |
| [`files.py` L157–L163](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/routers/files.py#L157-L163) | Chunked uploads: client-supplied `sha256_expected` is verified before the file is accepted |
| [`files.py` L219](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/routers/files.py#L219) | Hash sent in `X-Content-SHA256` response header so the browser can verify on download |

---

## ✅ 8. Encrypted File Storage using AES-GCM

**Status: Fully implemented** (and notably more sophisticated than a basic implementation)

Implemented in [`security.py` L62–L127](file:///c:/Users/muhammad/Downloads/SecureShare-main/backend/app/security.py#L62-L127) using AES-256-GCM:

```
File layout:  MAGIC(4) | segment | segment | ...
Segment:      last_flag(1) | ct_len(4) | nonce(12) | ciphertext+tag(variable)
```

Key design decisions:
- **AES-256** — 32-byte key from `AES_KEY_HEX`.
- **Fresh random 12-byte nonce per segment** — prevents nonce reuse.
- **Authenticated Encryption (AEAD)** — GCM tag detects tampering.
- **Segment AAD** = `segment_index + last_flag` — prevents segment reordering, dropping, or truncation attacks.
- **Streaming decrypt** — files are decrypted on-the-fly during download without loading them fully into memory.

---

## Summary

```
✅ SQLite schema          → models.py          (5 tables)
✅ Registration / login   → routers/auth.py    (POST /auth/register, /login)
✅ Argon2id hashing       → security.py        (+ timing attack mitigation)
✅ Authentication         → security.py + deps.py  (JWT Bearer, DB re-check)
✅ RBAC                   → deps.py + routers   (user / admin roles)
✅ HTTPS / TLS            → gen_certs.ps1 + run.py
✅ SHA-256 integrity      → security.py        (upload + download headers)
✅ AES-256-GCM storage    → security.py        (segmented streaming AEAD)
```

> [!TIP]
> All 8 tasks are implemented. The AES-GCM and SHA-256 implementations in particular go beyond a basic solution — they handle streaming for large files and protect against segment-reordering attacks.

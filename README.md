# SecureShare 2.0

> **A private file vault that travels as easily as a shared folder.**

SecureShare is a full-stack, encrypted file-sharing platform built for trusted LAN environments. It combines a FastAPI backend, a React/Vite interface, resumable uploads, per-user sharing, audit trails, and administrator controls.

<div align="center">

**Upload once. Encrypt automatically. Share deliberately. Download confidently.**

[Features](#-what-you-can-do) · [How it protects files](#-inside-the-security-model) · [Quick start](#-quick-start-windows) · [Architecture](#-architecture) · [API](#-api-map) · [Testing](#-testing) · [Deployment notes](#-lan-and-https)

</div>

---

## The idea

SecureShare turns a computer on a local network into a small private vault. Users can register, upload files, organize their own storage, share selected files with other users, and monitor account activity. The server never stores an uploaded file as ordinary plaintext, and the browser can independently verify a downloaded file's SHA-256 fingerprint.

It is designed for:

- Home and office LAN file sharing
- Small teams that need controlled access
- Security demonstrations and coursework
- Testing resumable uploads and authenticated encryption

> [!IMPORTANT]
> SecureShare is a local-network application, not a hosted zero-knowledge cloud service. Protect the AES key, database, storage directory, and HTTPS private key like secrets.

---

## What you can do

### For every member

- Create an account and sign in
- Upload files with drag-and-drop or a file picker
- Resume interrupted uploads chunk by chunk
- Search, sort, and switch between list and grid views
- Download files with browser-side integrity verification
- View uploads, downloads, shares, deletions, and failures
- Switch between light and dark themes

### For file owners

- Share a file with any active registered user
- Choose whether a recipient may download the file
- Revoke a share immediately
- Delete a file and remove its encrypted copy from disk

### For administrators

- View all registered users
- Enable or disable accounts
- Change user roles
- Inspect global transfer and audit events

---

## Inside the security model

### One file has three layers of protection

```text
Browser upload
      |
      |  SHA-256 fingerprint
      v
Resumable chunks ----> Temporary file ----> AES-256-GCM segments
                                              |
                                              v
                                        Encrypted storage
                                              |
                                              v
                                 Authenticated streaming download
```

| Layer | Technology | What it provides |
|---|---|---|
| Passwords | Argon2id | Memory-hard password hashing |
| Sessions | JWT Bearer tokens | Short-lived authenticated API access |
| Authorization | SQLAlchemy owner/share checks | Owner, recipient, and administrator boundaries |
| Integrity | SHA-256 | Upload verification and browser download checks |
| Storage | AES-256-GCM | Confidentiality plus tamper detection |
| Transfer | Optional TLS 1.2/1.3 | Encryption while data crosses the network |

### Password protection

Passwords are hashed with Argon2id before they enter the SQLite database. Login attempts are also throttled by username: five failures in five minutes trigger a short retry limit. Unknown usernames receive a dummy password verification, reducing timing differences between valid and invalid accounts.

### JWT access control

A successful login returns a JWT containing the user ID and role. The backend verifies the token signature and expiration on each request, then reloads the user's active status and role from the database.

This database re-check matters: disabling a user or changing a role takes effect immediately instead of waiting for the token to expire.

### AES-GCM at rest

Stored files are encrypted into 1 MB segments. Every segment uses:

- AES-256-GCM encryption
- A fresh random 12-byte nonce
- A 16-byte authentication tag
- Segment index and final-segment status as authenticated metadata

The encrypted file format is:

```text
SSE1 | segment | segment | segment
      |--------- each segment --------|
      final flag | length | nonce | ciphertext + GCM tag
```

The layout prevents simple truncation, reordered segments, and data modification from silently producing a valid download. If authentication fails, the download aborts as an integrity error.

### Resumable uploads

Before uploading, the browser retrieves the server chunk size and file limit. It computes a SHA-256 fingerprint, starts an upload session, and sends chunks out of order or with retries if necessary.

The server:

1. Accepts each chunk at its exact offset.
2. Records received chunk indices.
3. Rejects missing or incorrectly sized chunks.
4. Reassembles the temporary file.
5. Verifies the fingerprint.
6. Encrypts the file into storage.

Refreshes and failed transfers do not need to restart from the beginning.

### Audit trail

Registration, login, upload, download, sharing, revocation, deletion, admin changes, and failed operations can be recorded in the transfer/audit log.

The Activity view shows a user's events, while the Admin view can inspect the global trail.

---

## Architecture

```text
                      +-------------------------+
    Browser --------> | React + Vite interface  |
                      |  sessionStorage JWT     |
                      |  browser SHA-256        |
                      +------------+------------+
                                   |
                         HTTP or HTTPS API
                                   |
                      +------------v------------+
                      |  FastAPI backend        |
                      |  authentication / RBAC  |
                      |  resumable upload logic |
                      |  AES-GCM encryption     |
                      +-------+---------+-------+
                              |         |
                     SQLAlchemy ORM     Encrypted files
                              |         |
                         SQLite DB    storage/uploads
```

### Technology

**Backend**

- FastAPI
- Uvicorn
- SQLAlchemy
- SQLite
- Pydantic Settings
- PyJWT
- Argon2-cffi
- Cryptography / AESGCM

**Frontend**

- React 18
- Vite
- Native Fetch API
- Web Crypto SHA-256 API
- Server-Sent progress through resumable API calls
- Session storage for JWTs

---

## Project structure

```text
SecureShare/
├── backend/
│   ├── app/
│   │   ├── routers/
│   │   │   ├── auth.py       # register, login, current user
│   │   │   ├── files.py      # upload, download, delete
│   │   │   ├── shares.py     # sharing and revocation
│   │   │   ├── transfers.py  # personal activity
│   │   │   └── admin.py      # RBAC and admin reports
│   │   ├── config.py         # environment configuration
│   │   ├── deps.py           # bearer authentication dependencies
│   │   ├── models.py         # SQLite/SQLAlchemy models
│   │   ├── security.py       # Argon2, JWT, SHA-256, AES-GCM
│   │   └── main.py           # application setup and CORS
│   ├── scripts/
│   │   └── gen_certs.ps1     # local HTTPS certificate generation
│   ├── tests/
│   ├── run.py
│   ├── make_admin.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api.js            # API and resumable upload client
│   │   ├── App.jsx
│   │   ├── Dashboard.jsx
│   │   ├── Files.jsx
│   │   └── Admin.jsx
│   ├── .env.example
│   └── package.json
└── README.md
```

---

## Quick start (Windows)

### Requirements

- Python 3.11 or newer
- Node.js 18 or newer
- PowerShell
- Optional: OpenSSL for LAN HTTPS certificates

### 1. Start the backend

Open a PowerShell window in the project root:

```powershell
cd backend

python -m venv .venv
.\.venv\Scripts\Activate.ps1

python -m pip install -r requirements.txt
```

Create `backend/.env`:

```dotenv
SECRET_KEY=replace-with-at-least-32-random-characters
AES_KEY_HEX=replace-with-exactly-64-random-hex-characters
DATABASE_URL=sqlite:///./secureshare.db
STORAGE_DIR=./storage
TEMP_DIR=./storage/temp
MAX_FILE_SIZE_MB=100
CHUNK_SIZE_MB=4
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Generate strong random values:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
python -c "import secrets; print(secrets.token_hex(32))"
```

Paste the first result into `SECRET_KEY` and the second into `AES_KEY_HEX`.

> [!CAUTION]
> Back up `AES_KEY_HEX` securely. Changing or losing it makes existing encrypted files permanently unreadable.

Start the API:

```powershell
python run.py
```

- API: <http://localhost:8000>
- Interactive Swagger UI: <http://localhost:8000/docs>
- Health check: <http://localhost:8000/health>

### 2. Start the frontend

Open a second PowerShell window:

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>, register an account, and sign in.

### 3. Promote an administrator

Register a user through the interface, then run:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python make_admin.py <username>
```

Sign in again with that account. The Admin navigation item will appear.

---

## API map

| Area | Endpoint | Purpose |
|---|---|---|
| Health | `GET /health` | Basic service status |
| Config | `GET /config` | Upload size and chunk configuration |
| Auth | `POST /auth/register` | Create a user |
| Auth | `POST /auth/login` | Obtain a JWT |
| Auth | `GET /auth/me` | Return the current user |
| Files | `POST /files/upload` | Single-shot upload |
| Files | `GET /files` | List owned and shared files |
| Files | `GET /files/{id}` | Download a file |
| Files | `DELETE /files/{id}` | Delete a file |
| Resumable | `POST /files/upload/init` | Initialize a chunked upload |
| Resumable | `POST /files/upload/{session_id}/chunk` | Submit a chunk |
| Resumable | `GET /files/upload/{session_id}/status` | Inspect received chunks |
| Resumable | `POST /files/upload/{session_id}/complete` | Verify and encrypt |
| Resumable | `DELETE /files/upload/{session_id}` | Abort an upload |
| Sharing | `POST /shares?file_id=...` | Share with another user |
| Sharing | `GET /shares` | List outbound shares |
| Sharing | `DELETE /shares/{id}` | Revoke a share |
| Activity | `GET /transfers` | Personal audit events |
| Admin | `GET /admin/users` | List users |
| Admin | `PATCH /admin/users/{id}` | Enable, disable, or change roles |
| Admin | `GET /admin/transfers` | View global audit events |

---

## LAN and HTTPS

### Allow another computer to open SecureShare

1. Find this computer's LAN address, for example `192.168.1.20`.
2. Add the frontend origin to `CORS_ORIGINS`:

   ```dotenv
   CORS_ORIGINS=http://localhost:5173,http://192.168.1.20:5173
   ```

3. Restart the backend.
4. Open `http://<LAN-IP>:5173` from the other computer.
5. Allow TCP ports `5173` and `8000` through Windows Firewall.

### Enable HTTPS

Run the certificate generator from `backend/`:

```powershell
cd backend
powershell -ExecutionPolicy Bypass -File .\scripts\gen_certs.ps1
```

The script creates a local certificate authority and server certificate containing localhost and discovered LAN IP addresses.

Add these values to `backend/.env`:

```dotenv
TLS_CERTFILE=./certs/server.crt
TLS_KEYFILE=./certs/server.key
CORS_ORIGINS=https://localhost:5173,https://192.168.1.20:5173
```

Restart the backend. It will switch to HTTPS on port `8443`.

Import `backend/certs/ca.crt` into **Trusted Root Certification Authorities** on every client computer.

To serve the frontend over HTTPS in development, build it and host `frontend/dist/` behind an HTTPS server. Alternatively, keep the frontend on HTTPS localhost when testing browser fingerprint verification.

### Browser security behavior

The Web Crypto SHA-256 API is available on:

- HTTPS pages
- `localhost`

Plain HTTP over a LAN will still upload, encrypt, store, and download files, but the browser may skip browser-side fingerprint verification. The server still calculates SHA-256 during uploads and headers expose the recorded fingerprint.

For real shared-network use, HTTPS is strongly recommended.

---

## Testing

The test suite covers authentication, brute-force throttling, uploads, chunk resume, checksum mismatch, encrypted round trips, tampering, truncation, sharing, RBAC, audit events, and administration.

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
python -m pytest tests -q
```

Build the frontend separately:

```powershell
cd frontend
npm run build
```

---

## Defaults and limits

| Setting | Default |
|---|---:|
| API port | 8000 HTTP / 8443 HTTPS |
| Frontend port | 5173 |
| Maximum file size | 100 MB |
| Resumable chunk size | 4 MB |
| At-rest encryption segment | 1 MB |
| Access token lifetime | 60 minutes |
| Failed-login window | 5 minutes |
| Failed-login threshold | 5 |

All of the file, chunk, token, and CORS values are configurable through `backend/.env`.

---

## Security notes

SecureShare implements more than a typical course-project plaintext file server, but a few boundaries remain important:

- Do not expose plain HTTP SecureShare publicly.
- Use HTTPS for LAN traffic containing passwords or files.
- Keep `.env`, `AES_KEY_HEX`, `ca.key`, and `server.key` outside source control.
- Backup both the SQLite database and encrypted storage volume together.
- Treat AES key rotation as a migration: old files need re-encryption with the new key.
- The in-memory login throttle resets when the backend restarts.
- SQLite and local disk storage are suitable for a small trusted deployment, not an internet-scale distributed system.
- Authentication, encryption, and access control should be considered application controls; operating-system permissions and physical access remain critical.

---

## Contributing

1. Create a focused feature branch.
2. Add or update focused tests.
3. Run the backend test suite and frontend build.
4. Keep secrets, databases, uploads, certificates, and build outputs out of commits.

---

<div align="center">

**SecureShare 2.0 — a modern, encrypted LAN vault.**

</div>

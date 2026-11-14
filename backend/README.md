# SecureShare backend (FastAPI)

## Run (Windows PowerShell)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

Copy-Item .env.example .env
python -c "import secrets; print('SECRET_KEY=' + secrets.token_urlsafe(48))"
python -c "import secrets; print('AES_KEY_HEX=' + secrets.token_hex(32))"
notepad .env        # paste the two generated lines over the CHANGE_ME ones

python run.py       # http://localhost:8000/docs
```
Back up `AES_KEY_HEX`: without it every stored file is unrecoverable.

## Make an admin
Register the user via `/auth/register`, then: `python make_admin.py <username>`

## Tests
```powershell
pip install -r requirements-dev.txt
python -m pytest tests -q
```

## TLS on the LAN
`powershell -ExecutionPolicy Bypass -File .\scripts\gen_certs.ps1`, then set `TLS_CERTFILE=./certs/server.crt` and
`TLS_KEYFILE=./certs/server.key` in `.env`, restart, use `https://<LAN-IP>:8443/docs`.
Import `certs/ca.crt` into Trusted Root CAs on client machines. Add your frontend URL to `CORS_ORIGINS`.

## Endpoints
| Area | Endpoint |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Files | `POST /files/upload`, `GET /files`, `GET /files/{id}`, `DELETE /files/{id}` |
| Resumable | `POST /files/upload/init` → `POST /files/upload/{sid}/chunk` (form: `index`, file `chunk`) → `POST /files/upload/{sid}/complete`; `GET /files/upload/{sid}/status` (lists received indices for resume); `DELETE /files/upload/{sid}` |
| Sharing | `POST /shares?file_id=…` body `{shared_with_username, can_download}`, `GET /shares`, `DELETE /shares/{id}` |
| Audit | `GET /transfers` (own), `GET /admin/transfers` (admin) |
| Admin | `GET /admin/users`, `PATCH /admin/users/{id}` (`is_active`, `role`) |

Chunk rules: every chunk is exactly `chunk_size` bytes except the last; `total_chunks = ceil(total_size / chunk_size)`.
Chunks can arrive in any order and be re-sent.

## Storage format
Files are encrypted at rest with AES-256-GCM in 1 MB segments (each authenticated with its index and a last-segment flag),
so tampering, reordering and truncation are detected, and downloads stream without loading the file into memory.

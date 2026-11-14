# SecureShare

Encrypted LAN file sharing. `backend/` is FastAPI, `frontend/` is React (Vite).

## 1. Start the backend (PowerShell)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

Copy-Item .env.example .env
python -c "import secrets; print('SECRET_KEY=' + secrets.token_urlsafe(48))"
python -c "import secrets; print('AES_KEY_HEX=' + secrets.token_hex(32))"
notepad .env            # paste both lines over the CHANGE_ME ones

python run.py           # http://localhost:8000/docs
```
Back up `AES_KEY_HEX`: without it every stored file is unrecoverable.

## 2. Start the frontend (second PowerShell window)
```powershell
cd frontend
npm install
npm run dev             # http://localhost:5173
```
Register an account in the UI. To make yourself admin (shows the Admin tab):
```powershell
cd backend ; python make_admin.py <username>
```

## 3. Use it from other machines on the LAN
The frontend talks to the backend on the same host it was loaded from (port 8000, or 8443 over HTTPS).
1. Open `http://<your-LAN-IP>:5173` from another computer.
2. Add that exact origin to `CORS_ORIGINS` in `backend/.env` (comma-separated) and restart the backend, e.g.
   `CORS_ORIGINS=http://localhost:5173,http://192.168.1.20:5173`
3. Allow ports 5173 and 8000 (or 8443) through Windows Firewall.

## 4. HTTPS (recommended)
Run `backend\scripts\gen_certs.ps1`, set `TLS_CERTFILE` / `TLS_KEYFILE` in `backend/.env`, restart, and import
`certs\ca.crt` into Trusted Root CAs on each client. Then serve the frontend over HTTPS too
(`npm run build`, host `dist/` behind HTTPS) and list its https origin in `CORS_ORIGINS`.

Why it matters: browsers only offer the SHA-256 API on HTTPS or localhost. Over plain HTTP the app still works,
but the download integrity check in the browser is skipped (the server still hashes and encrypts everything).
Passwords and tokens also travel in clear text on plain HTTP, so use it for local testing only.

## Tests
```powershell
cd backend ; pip install -r requirements-dev.txt ; python -m pytest tests -q
```

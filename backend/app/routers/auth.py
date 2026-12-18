import time
from collections import defaultdict
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.schemas import RegisterIn, LoginIn, LoginChallengeOut, TwoFAVerifyIn, TokenOut, UserOut
from app.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_pending_2fa_token,
    decode_token,
    burn_password_time,
    generate_totp_secret,
    encrypt_totp_secret,
    decrypt_totp_secret,
    totp_provisioning_uri,
    totp_qr_data_url,
    verify_totp_code,
)
from app.deps import get_current_user
from app.audit import log

router = APIRouter(prefix="/auth", tags=["auth"])

# Simple in-memory brute-force throttle: 5 failures per username in 5 minutes.
# (Resets on restart and is per-process, which is fine for a LAN course project.)
MAX_FAILS = 5
WINDOW_SECONDS = 300
_fails = defaultdict(list)


def _recent_fails(key: str) -> list:
    cutoff = time.time() - WINDOW_SECONDS
    _fails[key] = [t for t in _fails[key] if t > cutoff]
    return _fails[key]


@router.post("/register", response_model=UserOut, status_code=201)
def register(payload: RegisterIn, db: Session = Depends(get_db)):
    username = payload.username.lower()
    email = payload.email.lower()
    if db.query(User).filter((User.username == username) | (User.email == email)).first():
        raise HTTPException(400, "Username or email already registered")
    user = User(username=username, email=email, password_hash=hash_password(payload.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    log(db, user.id, "register")
    return user


@router.post("/login", response_model=LoginChallengeOut)
def login(payload: LoginIn, db: Session = Depends(get_db)):
    key = payload.username.lower()
    if len(_recent_fails(key)) >= MAX_FAILS:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many failed attempts. Try again in a few minutes.")

    user = db.query(User).filter(User.username == key).first()
    if not user:
        burn_password_time(payload.password)
    if not user or not verify_password(payload.password, user.password_hash):
        _fails[key].append(time.time())
        if user:
            log(db, user.id, "login", status="failed", detail="bad password")
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid credentials")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account disabled")

    _fails.pop(key, None)
    temp_token = create_pending_2fa_token(user.id)

    # Mandatory TOTP: first login provisions Google Authenticator; subsequent logins only challenge.
    if not user.totp_enabled:
        secret = decrypt_totp_secret(user.totp_secret, user.id) if user.totp_secret else None
        if not secret:
            secret = generate_totp_secret()
            user.totp_secret = encrypt_totp_secret(secret, user.id)
            db.commit()
        uri = totp_provisioning_uri(secret, user.email)
        return LoginChallengeOut(
            requires_2fa=True,
            setup_required=True,
            temp_token=temp_token,
            secret=secret,
            otpauth_uri=uri,
            qr_data_url=totp_qr_data_url(uri),
        )

    return LoginChallengeOut(requires_2fa=True, setup_required=False, temp_token=temp_token)


@router.post("/login/2fa", response_model=TokenOut)
def login_2fa(payload: TwoFAVerifyIn, db: Session = Depends(get_db)):
    data = decode_token(payload.temp_token)
    if not data or data.get("typ") != "2fa_pending" or "sub" not in data:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired 2FA session. Please sign in again.")

    tkey = f"2fa:{data['sub']}"
    if len(_recent_fails(tkey)) >= MAX_FAILS:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many failed attempts. Try again in a few minutes.")

    user = db.query(User).filter(User.id == data["sub"]).first()
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account disabled")
    if not user.totp_secret:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "2FA setup not initialized")

    secret = decrypt_totp_secret(user.totp_secret, user.id)
    if not secret:
        raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, "Unable to decrypt 2FA secret")

    matched_step, is_replay = verify_totp_code(secret, payload.code, user.totp_last_step)
    if matched_step is None:
        _fails[tkey].append(time.time())
        log(db, user.id, "login", status="failed", detail="replayed 2fa code" if is_replay else "bad 2fa code")
        msg = (
            "Code already used. Wait for the next 6-digit code in Google Authenticator."
            if is_replay
            else "Invalid authentication code"
        )
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, msg)

    _fails.pop(tkey, None)
    first_setup = not user.totp_enabled
    user.totp_enabled = True
    user.totp_last_step = matched_step
    db.commit()

    if first_setup:
        log(db, user.id, "2fa_setup", detail="Google Authenticator enrolled")
    log(db, user.id, "login", detail="2fa")
    return TokenOut(access_token=create_access_token(user.id, user.role))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user

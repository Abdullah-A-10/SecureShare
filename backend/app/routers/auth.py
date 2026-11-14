import time
from collections import defaultdict
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.schemas import RegisterIn, LoginIn, TokenOut, UserOut
from app.security import hash_password, verify_password, create_access_token, burn_password_time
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


@router.post("/login", response_model=TokenOut)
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
    log(db, user.id, "login")
    return TokenOut(access_token=create_access_token(user.id, user.role))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user

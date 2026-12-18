from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text
from app.config import settings
from app.database import Base, engine
from app.routers import auth, files, shares, transfers, admin

Base.metadata.create_all(bind=engine)


def _ensure_user_2fa_columns() -> None:
    """Add mandatory 2FA columns to existing SQLite tables created before 2FA existed."""
    cols = {c["name"] for c in inspect(engine).get_columns("users")}
    stmts = []
    if "totp_secret" not in cols:
        stmts.append("ALTER TABLE users ADD COLUMN totp_secret TEXT")
    if "totp_enabled" not in cols:
        stmts.append("ALTER TABLE users ADD COLUMN totp_enabled BOOLEAN NOT NULL DEFAULT FALSE")
    if "totp_last_step" not in cols:
        stmts.append("ALTER TABLE users ADD COLUMN totp_last_step INTEGER")
    if stmts:
        with engine.begin() as conn:
            for s in stmts:
                conn.execute(text(s))


_ensure_user_2fa_columns()

app = FastAPI(title="SecureShare API", version="1.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "Content-Length", "X-Content-SHA256"],
)

app.include_router(auth.router)
app.include_router(files.router)
app.include_router(shares.router)
app.include_router(transfers.router)
app.include_router(admin.router)


@app.get("/health", tags=["health"])
def health():
    return {"status": "ok"}


@app.get("/config", tags=["health"])
def public_config():
    """Limits the client needs before it can start a chunked upload."""
    return {"chunk_size": settings.chunk_size_bytes, "max_file_size": settings.max_file_size_bytes}


@app.get("/", tags=["health"])
def root():
    return {"service": "SecureShare", "docs": "/docs"}

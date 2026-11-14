from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import Base, engine
from app.routers import auth, files, shares, transfers, admin

Base.metadata.create_all(bind=engine)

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

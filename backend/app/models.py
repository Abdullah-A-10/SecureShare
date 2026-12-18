import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, DateTime, ForeignKey, Boolean, Text
from sqlalchemy.orm import relationship
from app.database import Base


def gen_id() -> str:
    return uuid.uuid4().hex


def now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, default=gen_id)
    username = Column(String, unique=True, nullable=False, index=True)
    email = Column(String, unique=True, nullable=False, index=True)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False, default="user")  # 'user' | 'admin'
    is_active = Column(Boolean, default=True)
    totp_secret = Column(Text, nullable=True)
    totp_enabled = Column(Boolean, default=False, nullable=False)
    totp_last_step = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=now)


class File(Base):
    __tablename__ = "files"
    id = Column(String, primary_key=True, default=gen_id)
    owner_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    original_name = Column(String, nullable=False)
    stored_name = Column(String, nullable=False, unique=True)
    size = Column(Integer, nullable=False)
    sha256 = Column(String, nullable=False)
    content_type = Column(String, default="application/octet-stream")
    is_deleted = Column(Boolean, default=False)
    created_at = Column(DateTime, default=now)

    owner = relationship("User", foreign_keys=[owner_id], lazy="joined")

    @property
    def owner_username(self) -> str:
        return self.owner.username if self.owner else ""


class Share(Base):
    __tablename__ = "shares"
    id = Column(String, primary_key=True, default=gen_id)
    file_id = Column(String, ForeignKey("files.id"), nullable=False, index=True)
    shared_by = Column(String, ForeignKey("users.id"), nullable=False)
    shared_with = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    can_download = Column(Boolean, default=True)
    created_at = Column(DateTime, default=now)

    recipient = relationship("User", foreign_keys=[shared_with], lazy="joined")

    @property
    def shared_with_username(self) -> str:
        return self.recipient.username if self.recipient else ""


class Transfer(Base):
    """Audit log."""
    __tablename__ = "transfers"
    id = Column(String, primary_key=True, default=gen_id)
    file_id = Column(String, ForeignKey("files.id"), nullable=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    action = Column(String, nullable=False)
    status = Column(String, nullable=False, default="success")
    detail = Column(Text, default="")
    created_at = Column(DateTime, default=now, index=True)


class UploadSession(Base):
    """Resumable chunked upload. `received` is a comma-separated list of chunk indices."""
    __tablename__ = "upload_sessions"
    id = Column(String, primary_key=True, default=gen_id)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    original_name = Column(String, nullable=False)
    content_type = Column(String, default="application/octet-stream")
    total_size = Column(Integer, nullable=False)
    total_chunks = Column(Integer, nullable=False)
    chunk_size = Column(Integer, nullable=False)
    received = Column(Text, default="")
    temp_path = Column(String, nullable=False)
    sha256_expected = Column(String, nullable=True)
    created_at = Column(DateTime, default=now)

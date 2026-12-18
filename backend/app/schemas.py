from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, EmailStr, Field, ConfigDict


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_.-]+$")
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    username: str
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LoginChallengeOut(BaseModel):
    requires_2fa: bool = True
    setup_required: bool
    temp_token: str
    secret: Optional[str] = None
    otpauth_uri: Optional[str] = None
    qr_data_url: Optional[str] = None


class TwoFAVerifyIn(BaseModel):
    temp_token: str = Field(min_length=10)
    code: str = Field(pattern=r"^\d{6}$")


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    username: str
    email: EmailStr
    role: str
    is_active: bool
    totp_enabled: bool = False
    created_at: datetime


class AdminUserUpdate(BaseModel):
    is_active: Optional[bool] = None
    role: Optional[str] = Field(default=None, pattern=r"^(user|admin)$")


class FileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    original_name: str
    size: int
    sha256: str
    content_type: str
    created_at: datetime
    owner_id: str
    owner_username: str


class InitUploadIn(BaseModel):
    original_name: str = Field(min_length=1, max_length=255)
    total_size: int = Field(gt=0)
    total_chunks: int = Field(gt=0)
    content_type: str = "application/octet-stream"
    sha256_expected: Optional[str] = Field(default=None, pattern=r"^[A-Fa-f0-9]{64}$")


class InitUploadOut(BaseModel):
    session_id: str
    chunk_size: int


class ChunkStatusOut(BaseModel):
    session_id: str
    received_chunks: int
    total_chunks: int
    received_indices: List[int]


class ShareIn(BaseModel):
    shared_with_username: str
    can_download: bool = True


class ShareOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    file_id: str
    shared_by: str
    shared_with: str
    shared_with_username: str
    can_download: bool
    created_at: datetime


class TransferOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    user_id: str
    file_id: Optional[str]
    action: str
    status: str
    detail: str
    created_at: datetime

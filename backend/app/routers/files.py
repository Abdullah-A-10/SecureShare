import os
import uuid
from typing import List
from urllib.parse import quote

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, Form
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import User, File as FileModel, Share, UploadSession
from app.schemas import FileOut, InitUploadIn, InitUploadOut, ChunkStatusOut
from app.deps import get_current_user
from app.security import sha256_file, encrypt_file, decrypt_stream, safe_filename, DecryptionError
from app.audit import log

router = APIRouter(prefix="/files", tags=["files"])


def _remove(path: str) -> None:
    try:
        os.remove(path)
    except FileNotFoundError:
        pass


def _can_download(db: Session, user: User, f: FileModel) -> bool:
    if f.owner_id == user.id:
        return True
    share = db.query(Share).filter(Share.file_id == f.id, Share.shared_with == user.id).first()
    return share is not None and share.can_download


def _store(db: Session, user: User, tmp_path: str, name: str, ctype: str, size: int, sha: str, detail: str) -> FileModel:
    """Encrypt a finished temp file into storage and record it."""
    stored = f"{uuid.uuid4().hex}.enc"
    dst = os.path.join(settings.upload_dir, stored)
    try:
        encrypt_file(tmp_path, dst)
    except Exception:
        _remove(dst)
        raise
    finally:
        _remove(tmp_path)
    rec = FileModel(owner_id=user.id, original_name=name, stored_name=stored, size=size, sha256=sha,
                    content_type=ctype or "application/octet-stream")
    db.add(rec)
    db.commit()
    db.refresh(rec)
    log(db, user.id, "upload", rec.id, detail=f"{detail} sha256={sha}")
    return rec


# ---------- Single-shot upload ----------
@router.post("/upload", response_model=FileOut, status_code=201)
def upload(file: UploadFile = File(...), db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    tmp = os.path.join(settings.TEMP_DIR, f"{uuid.uuid4().hex}.tmp")
    size = 0
    try:
        with open(tmp, "wb") as out:
            while block := file.file.read(1024 * 1024):
                size += len(block)
                if size > settings.max_file_size_bytes:
                    raise HTTPException(413, f"File exceeds {settings.MAX_FILE_SIZE_MB} MB limit")
                out.write(block)
        if size == 0:
            raise HTTPException(400, "Empty file")
    except Exception:
        _remove(tmp)
        raise
    sha = sha256_file(tmp)
    return _store(db, user, tmp, safe_filename(file.filename), file.content_type, size, sha, "single")


# ---------- Chunked / resumable upload ----------
def _get_session(db: Session, session_id: str, user: User) -> UploadSession:
    s = db.query(UploadSession).filter(UploadSession.id == session_id, UploadSession.user_id == user.id).first()
    if not s:
        raise HTTPException(404, "Upload session not found")
    return s


def _received(s: UploadSession) -> set:
    return {int(x) for x in s.received.split(",") if x}


@router.post("/upload/init", response_model=InitUploadOut)
def init_upload(payload: InitUploadIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if payload.total_size > settings.max_file_size_bytes:
        raise HTTPException(413, f"File exceeds {settings.MAX_FILE_SIZE_MB} MB limit")
    cs = settings.chunk_size_bytes
    expected_chunks = -(-payload.total_size // cs)  # ceil
    if payload.total_chunks != expected_chunks:
        raise HTTPException(400, f"total_chunks must be {expected_chunks} for chunk size {cs} bytes")
    tmp = os.path.join(settings.TEMP_DIR, f"{uuid.uuid4().hex}.part")
    s = UploadSession(
        user_id=user.id, original_name=safe_filename(payload.original_name),
        content_type=payload.content_type, total_size=payload.total_size,
        total_chunks=payload.total_chunks, chunk_size=cs, temp_path=tmp,
        sha256_expected=payload.sha256_expected.lower() if payload.sha256_expected else None,
    )
    db.add(s)
    db.commit()
    db.refresh(s)
    open(tmp, "wb").close()
    return InitUploadOut(session_id=s.id, chunk_size=cs)


@router.get("/upload/{session_id}/status", response_model=ChunkStatusOut)
def upload_status(session_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    s = _get_session(db, session_id, user)
    got = sorted(_received(s))
    return ChunkStatusOut(session_id=s.id, received_chunks=len(got), total_chunks=s.total_chunks, received_indices=got)


@router.post("/upload/{session_id}/chunk")
def upload_chunk(
    session_id: str,
    index: int = Form(...),
    chunk: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    s = _get_session(db, session_id, user)
    if index < 0 or index >= s.total_chunks:
        raise HTTPException(400, "Invalid chunk index")

    # Every chunk is exactly chunk_size except the last one.
    offset = index * s.chunk_size
    expected_len = s.chunk_size if index < s.total_chunks - 1 else s.total_size - offset
    data = chunk.file.read(expected_len + 1)
    if len(data) != expected_len:
        raise HTTPException(400, f"Chunk {index} must be exactly {expected_len} bytes")

    # Chunks may arrive in any order and may be re-sent safely (idempotent overwrite).
    with open(s.temp_path, "r+b") as f:
        f.seek(offset)
        f.write(data)
    got = _received(s)
    got.add(index)
    s.received = ",".join(str(i) for i in sorted(got))
    db.commit()
    return {"received_chunks": len(got), "total_chunks": s.total_chunks}


@router.post("/upload/{session_id}/complete", response_model=FileOut, status_code=201)
def complete_upload(session_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    s = _get_session(db, session_id, user)
    missing = sorted(set(range(s.total_chunks)) - _received(s))
    if missing:
        raise HTTPException(400, f"Upload incomplete, missing chunks: {missing[:20]}")
    if os.path.getsize(s.temp_path) != s.total_size:
        raise HTTPException(400, "Assembled size does not match total_size")

    sha = sha256_file(s.temp_path)
    if s.sha256_expected and sha != s.sha256_expected:
        _remove(s.temp_path)
        db.delete(s)
        db.commit()
        log(db, user.id, "upload", status="failed", detail="checksum mismatch")
        raise HTTPException(400, "Checksum mismatch; upload discarded")

    name, ctype, size, tmp = s.original_name, s.content_type, s.total_size, s.temp_path
    rec = _store(db, user, tmp, name, ctype, size, sha, "resumable")
    db.delete(s)
    db.commit()
    return rec


@router.delete("/upload/{session_id}")
def abort_upload(session_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    s = _get_session(db, session_id, user)
    _remove(s.temp_path)
    db.delete(s)
    db.commit()
    return {"detail": "upload aborted"}


# ---------- Listing ----------
@router.get("", response_model=List[FileOut])
def list_files(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    owned = db.query(FileModel).filter(FileModel.owner_id == user.id, FileModel.is_deleted == False).all()  # noqa: E712
    shared_ids = [s.file_id for s in db.query(Share).filter(Share.shared_with == user.id).all()]
    shared = []
    if shared_ids:
        shared = db.query(FileModel).filter(FileModel.id.in_(shared_ids), FileModel.is_deleted == False).all()  # noqa: E712
    return owned + shared


# ---------- Download (streamed + decrypted) ----------
@router.get("/{file_id}")
def download(file_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rec = db.query(FileModel).filter(FileModel.id == file_id, FileModel.is_deleted == False).first()  # noqa: E712
    if not rec or not _can_download(db, user, rec):
        # Same answer for "doesn't exist" and "not yours" so IDs can't be probed.
        raise HTTPException(404, "File not found")

    path = os.path.join(settings.upload_dir, rec.stored_name)
    if not os.path.exists(path):
        log(db, user.id, "download", rec.id, status="failed", detail="stored file missing")
        raise HTTPException(410, "Stored file is missing")

    log(db, user.id, "download", rec.id, detail=f"sha256={rec.sha256}")

    def body():
        try:
            yield from decrypt_stream(path)
        except DecryptionError:
            # Headers are already sent; abort the connection so the client sees a failed download.
            raise RuntimeError("stored file failed integrity check")

    return StreamingResponse(
        body(),
        media_type=rec.content_type,
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{quote(rec.original_name)}",
            "Content-Length": str(rec.size),
            "X-Content-SHA256": rec.sha256,
            "X-Content-Type-Options": "nosniff",
        },
    )


# ---------- Delete ----------
@router.delete("/{file_id}")
def delete_file(file_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rec = db.query(FileModel).filter(FileModel.id == file_id, FileModel.is_deleted == False).first()  # noqa: E712
    if not rec:
        raise HTTPException(404, "File not found")
    if rec.owner_id != user.id and user.role != "admin":
        # Hide existence from users who can't even see the file
        if not _can_download(db, user, rec):
            raise HTTPException(404, "File not found")
        raise HTTPException(403, "Only the owner or an admin can delete")
    rec.is_deleted = True
    db.query(Share).filter(Share.file_id == rec.id).delete()
    db.commit()
    _remove(os.path.join(settings.upload_dir, rec.stored_name))  # remove ciphertext from disk too
    log(db, user.id, "delete", rec.id)
    return {"detail": "deleted"}

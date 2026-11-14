from typing import List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, Transfer
from app.schemas import TransferOut
from app.deps import get_current_user

router = APIRouter(prefix="/transfers", tags=["transfers"])


@router.get("", response_model=List[TransferOut])
def my_transfers(limit: int = Query(100, ge=1, le=500), db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    return (db.query(Transfer).filter(Transfer.user_id == user.id)
            .order_by(Transfer.created_at.desc()).limit(limit).all())

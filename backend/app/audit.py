from sqlalchemy.orm import Session
from app.models import Transfer


def log(db: Session, user_id: str, action: str, file_id=None, status="success", detail=""):
    db.add(Transfer(user_id=user_id, action=action, file_id=file_id, status=status, detail=detail))
    db.commit()

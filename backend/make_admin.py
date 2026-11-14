"""Promote an existing user to admin.   Usage:  python make_admin.py <username>"""
import sys
from app.database import SessionLocal, Base, engine
from app.models import User

Base.metadata.create_all(bind=engine)

if len(sys.argv) != 2:
    sys.exit("Usage: python make_admin.py <username>")

db = SessionLocal()
u = db.query(User).filter(User.username == sys.argv[1].lower()).first()
if not u:
    sys.exit(f"No such user: {sys.argv[1]} (register first via POST /auth/register)")
u.role = "admin"
db.commit()
print(f"{u.username} is now an admin")

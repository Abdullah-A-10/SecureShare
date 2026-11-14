import os
import sys
import tempfile
import secrets

# Configure the app for an isolated test run BEFORE it is imported.
_tmp = tempfile.mkdtemp(prefix="secureshare_test_")
os.environ["SECRET_KEY"] = secrets.token_urlsafe(48)
os.environ["AES_KEY_HEX"] = secrets.token_hex(32)
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"
os.environ["STORAGE_DIR"] = f"{_tmp}/storage"
os.environ["TEMP_DIR"] = f"{_tmp}/storage/temp"
os.environ["CHUNK_SIZE_MB"] = "1"
os.environ["MAX_FILE_SIZE_MB"] = "5"
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.models import User
from app.routers import auth as auth_router


@pytest.fixture(scope="session")
def client():
    return TestClient(app)


@pytest.fixture(autouse=True)
def _reset_throttle():
    auth_router._fails.clear()


def make_user(client, name, password="password123"):
    r = client.post("/auth/register", json={"username": name, "email": f"{name}@example.com", "password": password})
    assert r.status_code in (201, 400), r.text
    r = client.post("/auth/login", json={"username": name, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def promote(name):
    db = SessionLocal()
    db.query(User).filter(User.username == name).update({"role": "admin"})
    db.commit()
    db.close()


@pytest.fixture(scope="session")
def alice(client):
    return make_user(client, "alice")


@pytest.fixture(scope="session")
def bob(client):
    return make_user(client, "bob")


@pytest.fixture(scope="session")
def carol(client):
    return make_user(client, "carol")

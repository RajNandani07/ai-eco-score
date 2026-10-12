"""Small demo-only signed cookie session."""

import base64
import binascii
import hashlib
import hmac
import os
import secrets
import time

from fastapi import Request

DEMO_USER = os.getenv("ECO_DEMO_USER", "demo@ecoscore.local")
DEMO_PASSWORD = os.getenv("ECO_DEMO_PASSWORD", "demo123")
SESSION_SECRET = os.getenv("ECO_SESSION_SECRET", "").encode() or secrets.token_bytes(32)
SESSION_SECONDS = 8 * 60 * 60
COOKIE_NAME = "eco_session"


def authenticate(username: str, password: str) -> bool:
    return hmac.compare_digest(username, DEMO_USER) and hmac.compare_digest(password, DEMO_PASSWORD)


def issue_session() -> str:
    payload = f"{DEMO_USER}:{int(time.time()) + SESSION_SECONDS}".encode()
    body = base64.urlsafe_b64encode(payload).decode().rstrip("=")
    signature = hmac.new(SESSION_SECRET, body.encode(), hashlib.sha256).hexdigest()
    return f"{body}.{signature}"


def current_user(request: Request) -> str | None:
    token = request.cookies.get(COOKIE_NAME, "")
    try:
        body, signature = token.rsplit(".", 1)
        expected = hmac.new(SESSION_SECRET, body.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(signature, expected):
            return None
        username, expires = base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)).decode().rsplit(":", 1)
        if username == DEMO_USER and int(expires) > time.time():
            return username
    except (ValueError, UnicodeDecodeError, binascii.Error):
        pass
    return None

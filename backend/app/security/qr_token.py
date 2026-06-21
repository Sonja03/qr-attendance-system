from __future__ import annotations

from datetime import datetime, timedelta, timezone
from hashlib import sha256
from secrets import token_urlsafe

import jwt


QR_TOKEN_TYPE = "attendance_qr"
QR_TOKEN_ALGORITHM = "HS256"


def generate_attendance_qr_token(session_id: int, course_id: int, ttl_seconds: int, secret: str) -> str:
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)
    payload = {
        "session_id": session_id,
        "course_id": course_id,
        "type": QR_TOKEN_TYPE,
        "nonce": token_urlsafe(24),
        "exp": expires_at,
    }
    return jwt.encode(payload, secret, algorithm=QR_TOKEN_ALGORITHM)


def decode_attendance_qr_token(token: str, secret: str) -> dict:
    return jwt.decode(token, secret, algorithms=[QR_TOKEN_ALGORITHM])


def hash_token(token: str) -> str:
    # U bazu cuvamo samo hash tokena, ne raw JWT.
    return sha256(token.encode("utf-8")).hexdigest()

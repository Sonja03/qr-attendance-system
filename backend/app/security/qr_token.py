from __future__ import annotations

from datetime import datetime, timedelta, timezone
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

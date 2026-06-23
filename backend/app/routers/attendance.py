from __future__ import annotations

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.auth.keycloak import CurrentUser, get_optional_current_user
from app.database import get_db
from app.models import SessionStatus
from app.schemas import AttendanceCheckInRequest, AttendanceCheckInResponse, AttendanceDeleteResponse
from app.security.qr_token import QR_TOKEN_TYPE, decode_attendance_qr_token, hash_token
from app.services import attendance_service

router = APIRouter(prefix="/attendance", tags=["attendance"])


@router.post("/check-in", response_model=AttendanceCheckInResponse, status_code=status.HTTP_201_CREATED)
async def check_in_attendance(
    payload: AttendanceCheckInRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser | None = Depends(get_optional_current_user),
) -> AttendanceCheckInResponse:
    settings = get_settings()

    try:
        token_payload = decode_attendance_qr_token(payload.token, settings.jwt_secret)
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="QR token je istekao.") from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="QR token nije validan.") from exc

    if token_payload.get("type") != QR_TOKEN_TYPE:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="QR token nije validan.")

    session_id = token_payload.get("session_id")
    course_id = token_payload.get("course_id")
    if not isinstance(session_id, int) or not isinstance(course_id, int):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="QR token nije validan.")

    session = await attendance_service.get_session(db, session_id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sesija ne postoji.")

    if session.course_id != course_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="QR token nije validan.")

    if session.status != SessionStatus.ACTIVE:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Sesija nije aktivna.")

    student_email = current_user.email if current_user and current_user.is_student else str(payload.student_email).lower()
    student = await attendance_service.get_student_by_email(db, student_email)
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student ne postoji.")

    belongs_to_course = await attendance_service.student_belongs_to_course(db, student.id, course_id)
    if not belongs_to_course:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Student nije na ovom predmetu.")

    existing_attendance = await attendance_service.get_existing_attendance(db, session_id, student.id)
    if existing_attendance is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Student je vec evidentiran za ovu sesiju.",
        )

    try:
        attendance = await attendance_service.create_attendance(
            db=db,
            session_id=session_id,
            student_id=student.id,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
            token_hash=hash_token(payload.token),
        )
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Student je vec evidentiran za ovu sesiju.",
        ) from exc

    return AttendanceCheckInResponse(
        message="Prisustvo je evidentirano.",
        attendance_id=attendance.id,
        session_id=session_id,
        course_id=course_id,
        student_email=student.email,
        check_in_time=attendance.check_in_time,
    )


@router.delete("/{attendance_id}", response_model=AttendanceDeleteResponse)
async def delete_attendance(
    attendance_id: int,
    db: AsyncSession = Depends(get_db),
) -> AttendanceDeleteResponse:
    row = await attendance_service.get_attendance_with_student(db, attendance_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unos prisustva ne postoji.")

    attendance, student = row
    response = AttendanceDeleteResponse(
        message="Unos prisustva je obrisan.",
        deleted_attendance_id=attendance.id,
        session_id=attendance.session_id,
        student_id=student.id,
        student_email=student.email,
    )

    await attendance_service.delete_attendance(db, attendance.id)
    return response

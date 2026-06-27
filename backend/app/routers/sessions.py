from __future__ import annotations

from urllib.parse import urlsplit, urlunsplit

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.models import SessionStatus
from app.schemas import SessionAttendanceDashboard, SessionAttendanceItem, SessionCreate, SessionQrTokenRead, SessionRead
from app.security.qr_token import generate_attendance_qr_token
from app.services import attendance_service, session_service

router = APIRouter(tags=["sessions"])


@router.post("/sessions", response_model=SessionRead, status_code=status.HTTP_201_CREATED)
async def create_session(payload: SessionCreate, db: AsyncSession = Depends(get_db)) -> SessionRead:
    course = await session_service.get_course(db, payload.course_id)
    if course is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Predmet ne postoji.")

    return await session_service.create_session(db, payload)


@router.get("/sessions/{session_id}", response_model=SessionRead)
async def get_session(session_id: int, db: AsyncSession = Depends(get_db)) -> SessionRead:
    session = await session_service.get_session(db, session_id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sesija ne postoji.")

    return session


@router.get("/sessions/{session_id}/qr", response_model=SessionQrTokenRead)
async def get_session_qr_token(
    session_id: int,
    x_frontend_origin: str | None = Header(default=None, alias="X-Frontend-Origin"),
    db: AsyncSession = Depends(get_db),
) -> SessionQrTokenRead:
    session = await session_service.get_session(db, session_id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sesija ne postoji.")

    if session.status != SessionStatus.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="QR token se moze generisati samo za aktivnu sesiju.",
        )

    settings = get_settings()
    token = generate_attendance_qr_token(
        session_id=session.id,
        course_id=session.course_id,
        ttl_seconds=settings.qr_token_ttl_seconds,
        secret=settings.jwt_secret,
    )
    frontend_origin = x_frontend_origin or settings.frontend_url
    parsed_frontend_url = urlsplit(frontend_origin.strip())
    scheme = "https" if parsed_frontend_url.scheme == "http" else parsed_frontend_url.scheme or "https"
    frontend_url = urlunsplit((scheme, parsed_frontend_url.netloc, parsed_frontend_url.path.rstrip("/"), "", ""))
    scan_url = f"{frontend_url}/scan?token={token}"

    return SessionQrTokenRead(
        token=token,
        scan_url=scan_url,
        expires_in=settings.qr_token_ttl_seconds,
        session_id=session.id,
        course_id=session.course_id,
    )


@router.get("/sessions/{session_id}/attendance", response_model=SessionAttendanceDashboard)
async def get_session_attendance(
    session_id: int,
    db: AsyncSession = Depends(get_db),
) -> SessionAttendanceDashboard:
    session = await session_service.get_session(db, session_id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sesija ne postoji.")

    course = await session_service.get_course(db, session.course_id)
    if course is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Predmet ne postoji.")

    rows = await attendance_service.get_session_attendances(db, session_id)
    attendances = [
        SessionAttendanceItem(
            attendance_id=attendance.id,
            session_id=attendance.session_id,
            student_id=student.id,
            first_name=student.first_name,
            last_name=student.last_name,
            index_number=student.index_number,
            email=student.email,
            check_in_time=attendance.check_in_time,
            ip_address=attendance.ip_address,
            user_agent=attendance.user_agent,
            suspicious=attendance.suspicious,
        )
        for attendance, student in rows
    ]

    return SessionAttendanceDashboard(
        session_id=session.id,
        course_id=course.id,
        course_name=course.name,
        course_code=course.code,
        session_status=session.status,
        total_attendance=len(attendances),
        attendances=attendances,
    )


@router.get("/courses/{course_id}/sessions", response_model=list[SessionRead])
async def get_course_sessions(course_id: int, db: AsyncSession = Depends(get_db)) -> list[SessionRead]:
    course = await session_service.get_course(db, course_id)
    if course is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Predmet ne postoji.")

    return await session_service.get_course_sessions(db, course_id)


@router.post("/sessions/{session_id}/activate", response_model=SessionRead)
async def activate_session(session_id: int, db: AsyncSession = Depends(get_db)) -> SessionRead:
    session = await session_service.get_session(db, session_id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sesija ne postoji.")

    if session.status == SessionStatus.ACTIVE:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Sesija je vec aktivna.")

    if session.status == SessionStatus.CLOSED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Zatvorena sesija se ne moze ponovo aktivirati.",
        )

    return await session_service.activate_session(db, session)


@router.post("/sessions/{session_id}/close", response_model=SessionRead)
async def close_session(session_id: int, db: AsyncSession = Depends(get_db)) -> SessionRead:
    session = await session_service.get_session(db, session_id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sesija ne postoji.")

    if session.status == SessionStatus.CLOSED:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Sesija je vec zatvorena.")

    return await session_service.close_session(db, session)

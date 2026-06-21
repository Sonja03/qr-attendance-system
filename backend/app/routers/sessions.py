from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import SessionStatus
from app.schemas import SessionCreate, SessionRead
from app.services import session_service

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

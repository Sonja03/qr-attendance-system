from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Course, Session, SessionStatus
from app.schemas import SessionCreate


async def get_course(db: AsyncSession, course_id: int) -> Course | None:
    result = await db.execute(select(Course).where(Course.id == course_id))
    return result.scalar_one_or_none()


async def get_session(db: AsyncSession, session_id: int) -> Session | None:
    result = await db.execute(select(Session).where(Session.id == session_id))
    return result.scalar_one_or_none()


async def get_course_sessions(db: AsyncSession, course_id: int) -> list[Session]:
    result = await db.execute(
        select(Session)
        .where(Session.course_id == course_id)
        .order_by(Session.date.desc(), Session.start_time.desc(), Session.id.desc())
    )
    return list(result.scalars().all())


async def create_session(db: AsyncSession, payload: SessionCreate) -> Session:
    session = Session(
        course_id=payload.course_id,
        activity_type=payload.activity_type,
        date=payload.date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        group_number=payload.group_number,
        status=SessionStatus.CREATED,
        created_by_email=payload.created_by_email,
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return session


async def activate_session(db: AsyncSession, session: Session) -> Session:
    session.status = SessionStatus.ACTIVE
    await db.commit()
    await db.refresh(session)
    return session


async def close_session(db: AsyncSession, session: Session) -> Session:
    session.status = SessionStatus.CLOSED
    await db.commit()
    await db.refresh(session)
    return session

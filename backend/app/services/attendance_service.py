from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Attendance, CourseStudent, Session, Student


async def get_session(db: AsyncSession, session_id: int) -> Session | None:
    result = await db.execute(select(Session).where(Session.id == session_id))
    return result.scalar_one_or_none()


async def get_student_by_email(db: AsyncSession, email: str) -> Student | None:
    result = await db.execute(select(Student).where(Student.email == email))
    return result.scalar_one_or_none()


async def student_belongs_to_course(db: AsyncSession, student_id: int, course_id: int) -> bool:
    result = await db.execute(
        select(CourseStudent.id).where(
            CourseStudent.student_id == student_id,
            CourseStudent.course_id == course_id,
        )
    )
    return result.scalar_one_or_none() is not None


async def get_existing_attendance(db: AsyncSession, session_id: int, student_id: int) -> Attendance | None:
    result = await db.execute(
        select(Attendance).where(
            Attendance.session_id == session_id,
            Attendance.student_id == student_id,
        )
    )
    return result.scalar_one_or_none()


async def get_session_attendances(db: AsyncSession, session_id: int) -> list[tuple[Attendance, Student]]:
    result = await db.execute(
        select(Attendance, Student)
        .join(Student, Student.id == Attendance.student_id)
        .where(Attendance.session_id == session_id)
        .order_by(Attendance.check_in_time.desc())
    )
    return list(result.all())


async def get_attendance_with_student(db: AsyncSession, attendance_id: int) -> tuple[Attendance, Student] | None:
    result = await db.execute(
        select(Attendance, Student)
        .join(Student, Student.id == Attendance.student_id)
        .where(Attendance.id == attendance_id)
    )
    return result.one_or_none()


async def create_attendance(
    db: AsyncSession,
    session_id: int,
    student_id: int,
    ip_address: str | None,
    user_agent: str | None,
    token_hash: str,
) -> Attendance:
    attendance = Attendance(
        session_id=session_id,
        student_id=student_id,
        check_in_time=datetime.now(timezone.utc),
        ip_address=ip_address,
        user_agent=user_agent,
        token_hash=token_hash,
        suspicious=False,
    )
    db.add(attendance)
    await db.commit()
    await db.refresh(attendance)
    return attendance


async def delete_attendance(db: AsyncSession, attendance_id: int) -> None:
    await db.execute(delete(Attendance).where(Attendance.id == attendance_id))
    await db.commit()

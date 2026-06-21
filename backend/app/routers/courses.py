"""
Router za dohvat predmeta i studenata prijavljenih na predmet.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Course, CourseStudent, Student
from app.schemas import CourseInfo, StudentOut

router = APIRouter(prefix="/api/courses", tags=["courses"])


@router.get("", response_model=list[CourseInfo])
async def list_courses(db: AsyncSession = Depends(get_db)) -> list[Course]:
    result = await db.execute(select(Course).order_by(Course.id))
    return list(result.scalars().all())


@router.get("/{course_id}", response_model=CourseInfo)
async def get_course(course_id: int, db: AsyncSession = Depends(get_db)) -> Course:
    course = await db.get(Course, course_id)
    if course is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Predmet nije pronađen.")
    return course


@router.get("/{course_id}/students", response_model=list[StudentOut])
async def get_course_students(course_id: int, db: AsyncSession = Depends(get_db)) -> list[Student]:
    course = await db.get(Course, course_id)
    if course is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Predmet nije pronađen.")

    stmt = (
        select(Student)
        .join(CourseStudent, CourseStudent.student_id == Student.id)
        .where(CourseStudent.course_id == course_id)
        .order_by(Student.last_name, Student.first_name)
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())

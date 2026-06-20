"""
Servisni sloj za kreiranje/dohvatanje predmeta i upis studenata pri uploadu
evidencione liste.
"""
from __future__ import annotations

import logging

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Course, CourseStudent, Student
from app.services.file_parser import CourseMetadata, ParsedStudent

logger = logging.getLogger(__name__)


async def get_or_create_course(
    db: AsyncSession,
    metadata: CourseMetadata,
    employee_email: str,
) -> tuple[Course, bool]:
    """
    Vraca postojeci predmet ako za istog zaposlenog vec postoji predmet sa
    istom sifrom i grupom, u suprotnom kreira novi.
    """
    stmt = select(Course).where(
        Course.code == metadata.code,
        Course.group_name == metadata.group_name,
        Course.employee_email == employee_email,
    )
    result = await db.execute(stmt)
    existing_course = result.scalar_one_or_none()

    if existing_course is not None:
        return existing_course, False

    course = Course(
        name=metadata.name,
        code=metadata.code,
        study_program=metadata.study_program,
        study_type=metadata.study_type,
        study_year=metadata.study_year,
        semester=metadata.semester,
        class_type=metadata.class_type,
        group_name=metadata.group_name,
        employee_email=employee_email,
    )
    db.add(course)
    await db.flush()
    return course, True


async def sync_students_with_course(
    db: AsyncSession,
    course: Course,
    students: list[ParsedStudent],
) -> tuple[int, int]:
    """
    Za svakog studenta iz parsirane liste: koristi postojeceg ili kreira novog,
    pa ga povezuje sa predmetom (preskace ako veza vec postoji).
    Vraca (broj_novih_studenata, broj_vec_postojecih_studenata).
    """
    new_count = 0
    existing_count = 0

    for parsed_student in students:
        try:
            async with db.begin_nested():
                student = await _get_or_create_student(db, parsed_student)
                is_new = student.id is None
                if is_new:
                    db.add(student)
                    await db.flush()

                await _link_student_to_course(db, course, student)
        except SQLAlchemyError as exc:
            # Greska oko jednog studenta ne smije srusiti citav upload.
            logger.warning(
                "Preskacem studenta sa indeksom '%s' zbog greske u bazi: %s",
                parsed_student.index_number,
                exc,
            )
            continue

        if is_new:
            new_count += 1
        else:
            existing_count += 1

    return new_count, existing_count


async def _get_or_create_student(db: AsyncSession, parsed_student: ParsedStudent) -> Student:
    stmt = select(Student).where(Student.index_number == parsed_student.index_number)
    result = await db.execute(stmt)
    student = result.scalar_one_or_none()

    if student is not None:
        return student

    return Student(
        first_name=parsed_student.first_name,
        last_name=parsed_student.last_name,
        index_number=parsed_student.index_number,
        email=parsed_student.email,
    )


async def _link_student_to_course(db: AsyncSession, course: Course, student: Student) -> None:
    stmt = select(CourseStudent).where(
        CourseStudent.course_id == course.id,
        CourseStudent.student_id == student.id,
    )
    result = await db.execute(stmt)
    link = result.scalar_one_or_none()

    if link is None:
        db.add(CourseStudent(course_id=course.id, student_id=student.id))
        await db.flush()

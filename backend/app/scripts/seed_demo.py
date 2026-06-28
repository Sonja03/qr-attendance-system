from __future__ import annotations

import asyncio
import os
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from hashlib import sha256
from pathlib import Path

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import Base, SessionLocal, engine
from app.models import ActivityType, Attendance, Course, CourseStudent, Session, SessionStatus, Student, User, UserRole
from app.services import course_service
from app.services.file_parser import SUPPORTED_EXTENSIONS, ParsedAttendanceList, get_file_extension, parse_attendance_list


UPLOAD_EMPLOYEE_EMAIL = "test@etf.unibl.org"
SESSION_OWNER_EMAIL = "profesor@example.edu"
SESSION_COUNT_PER_COURSE = 6
CLOSED_SESSIONS_PER_COURSE = 5
IGNORED_TEST_FILE_NAMES = {"st_spisak_studenata_na_predmetu_aktivnost_2296_ng1_L.xlsx"}
IGNORED_TEST_COURSE_CODES = {"2296"}

KEYCLOAK_DEMO_EMAILS = {
    "nevena.jovanovic@student.example.edu",
    "jelica.vucic@student.example.edu",
    "sonja.galic@student.example.edu",
    "nikolina.gataric@student.example.edu",
    "mihajlo.jojic@student.example.edu",
}


@dataclass(frozen=True)
class SeededCourse:
    course: Course
    parsed: ParsedAttendanceList
    source_file: Path


async def main() -> None:
    test_files = find_test_files()

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    async with SessionLocal() as db:
        await ensure_seed_user(db)
        await cleanup_legacy_demo_seed(db)
        await cleanup_ignored_test_courses(db)

        seeded_courses: list[SeededCourse] = []
        for file_path in test_files:
            seeded_courses.append(await upload_test_file(db, file_path))

        await db.flush()
        await reset_sessions_for_courses(db, [item.course.id for item in seeded_courses])
        for course_index, item in enumerate(seeded_courses):
            await seed_sessions_for_course(db, item.course, course_index)

        await db.commit()

    print("Demo seed zavrsen.")
    print(f"Ucitanih test fajlova: {len(test_files)}")
    print(f"Predmeta: {len(seeded_courses)}")
    print(f"Sesija po predmetu: {SESSION_COUNT_PER_COURSE} ({CLOSED_SESSIONS_PER_COURSE} zatvorenih + 1 aktivna)")


def find_test_files() -> list[Path]:
    explicit_dir = os.getenv("DEMO_TEST_FILES_DIR")
    candidate_dirs = [
        Path(explicit_dir) if explicit_dir else None,
        Path.cwd() / "testfiles",
        Path.cwd() / "test_files",
        Path("/app/testfiles"),
        Path("/app/test_files"),
        Path("/repo/testfiles"),
        Path("/repo/test_files"),
    ]

    for directory in candidate_dirs:
        if directory and directory.exists() and directory.is_dir():
            files = sorted(
                path
                for path in directory.iterdir()
                if path.is_file() and get_file_extension(path.name) in SUPPORTED_EXTENSIONS
                and not is_ignored_test_file(path)
            )
            if files:
                return files

    searched = ", ".join(str(path) for path in candidate_dirs if path)
    raise RuntimeError(
        "Nisu pronadjeni test fajlovi za seed. "
        "Ocekivan je folder 'testfiles' ili 'test_files' sa .xlsx/.csv fajlovima. "
        f"Pretrazene putanje: {searched}"
    )


def is_ignored_test_file(file_path: Path) -> bool:
    return file_path.name.lower() in {name.lower() for name in IGNORED_TEST_FILE_NAMES}


async def ensure_seed_user(db: AsyncSession) -> None:
    await upsert_user(db, SESSION_OWNER_EMAIL, "Demo Profesor", UserRole.EMPLOYEE)


async def upsert_user(db: AsyncSession, email: str, full_name: str, role: UserRole) -> None:
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if user is None:
        db.add(User(email=email, full_name=full_name, role=role))
    else:
        user.full_name = full_name
        user.role = role


async def cleanup_legacy_demo_seed(db: AsyncSession) -> None:
    legacy_course_ids = select(Course.id).where(Course.code.like("DEMO-%"))
    legacy_session_ids = select(Session.id).where(Session.course_id.in_(legacy_course_ids))

    await db.execute(delete(Attendance).where(Attendance.session_id.in_(legacy_session_ids)))
    await db.execute(delete(Session).where(Session.course_id.in_(legacy_course_ids)))
    await db.execute(delete(CourseStudent).where(CourseStudent.course_id.in_(legacy_course_ids)))
    await db.execute(delete(Course).where(Course.code.like("DEMO-%")))
    await db.execute(delete(User).where(User.email.like("%@student.example.edu"), User.role == UserRole.STUDENT))

    orphan_demo_students = select(Student.id).where(Student.index_number.like("DEMO-%"))
    await db.execute(delete(CourseStudent).where(CourseStudent.student_id.in_(orphan_demo_students)))
    await db.execute(delete(Student).where(Student.index_number.like("DEMO-%")))
    await db.flush()


async def cleanup_ignored_test_courses(db: AsyncSession) -> None:
    ignored_course_ids = select(Course.id).where(
        Course.code.in_(IGNORED_TEST_COURSE_CODES),
        Course.employee_email == UPLOAD_EMPLOYEE_EMAIL,
    )
    ignored_session_ids = select(Session.id).where(Session.course_id.in_(ignored_course_ids))

    await db.execute(delete(Attendance).where(Attendance.session_id.in_(ignored_session_ids)))
    await db.execute(delete(Session).where(Session.course_id.in_(ignored_course_ids)))
    await db.execute(delete(CourseStudent).where(CourseStudent.course_id.in_(ignored_course_ids)))
    await db.execute(delete(Course).where(Course.id.in_(ignored_course_ids)))
    await db.flush()


async def upload_test_file(db: AsyncSession, file_path: Path) -> SeededCourse:
    parsed = parse_attendance_list(file_path.name, file_path.read_bytes())
    course, _ = await course_service.get_or_create_course(db, parsed.metadata, UPLOAD_EMPLOYEE_EMAIL)
    await course_service.sync_students_with_course(db, course, parsed.students)
    await db.flush()
    return SeededCourse(course=course, parsed=parsed, source_file=file_path)


async def reset_sessions_for_courses(db: AsyncSession, course_ids: list[int]) -> None:
    session_ids = select(Session.id).where(Session.course_id.in_(course_ids))
    await db.execute(delete(Attendance).where(Attendance.session_id.in_(session_ids)))
    await db.execute(delete(Session).where(Session.course_id.in_(course_ids)))
    await db.flush()


async def seed_sessions_for_course(db: AsyncSession, course: Course, course_index: int) -> None:
    students = await get_course_students(db, course.id)
    if not students:
        return

    base_date = date.today() - timedelta(days=7 * CLOSED_SESSIONS_PER_COURSE)
    for session_index in range(CLOSED_SESSIONS_PER_COURSE):
        session = Session(
            course_id=course.id,
            activity_type=session_activity(session_index),
            date=base_date + timedelta(days=session_index * 7),
            start_time=time(8 + (session_index % 3) * 2, 15),
            end_time=time(9 + (session_index % 3) * 2, 45),
            group_number=course_index + 1,
            status=SessionStatus.CLOSED,
            created_by_email=SESSION_OWNER_EMAIL,
        )
        db.add(session)
        await db.flush()
        await add_closed_session_attendance(db, session, students, session_index)

    active_session = Session(
        course_id=course.id,
        activity_type=ActivityType.LAB_EXERCISES,
        date=date.today(),
        start_time=time(12, 15),
        end_time=time(13, 45),
        group_number=course_index + 1,
        status=SessionStatus.ACTIVE,
        created_by_email=SESSION_OWNER_EMAIL,
    )
    db.add(active_session)
    await db.flush()
    await add_active_session_attendance(db, active_session, students)


async def get_course_students(db: AsyncSession, course_id: int) -> list[Student]:
    result = await db.execute(
        select(Student)
        .join(CourseStudent, CourseStudent.student_id == Student.id)
        .where(CourseStudent.course_id == course_id)
        .order_by(Student.last_name, Student.first_name)
    )
    return list(result.scalars().all())


def session_activity(session_index: int) -> ActivityType:
    activities = (
        ActivityType.LECTURE,
        ActivityType.AUDITORY_EXERCISES,
        ActivityType.LAB_EXERCISES,
    )
    return activities[session_index % len(activities)]


async def add_closed_session_attendance(
    db: AsyncSession,
    session: Session,
    students: list[Student],
    session_index: int,
) -> None:
    weak_session = session_index == 3
    for student_index, student in enumerate(students):
        if should_attend(student, student_index, session_index, weak_session):
            await add_attendance(
                db,
                session,
                student,
                minutes_after_start=4 + (student_index % 32),
                ip_suffix=20 + (student_index % 180),
                suspicious=(student_index % 97 == 0 and session_index in {2, 4}),
            )


async def add_active_session_attendance(db: AsyncSession, session: Session, students: list[Student]) -> None:
    # Keycloak demo naloge ostavljamo slobodne za live QR scan tokom odbrane.
    active_students = [student for student in students if student.email not in KEYCLOAK_DEMO_EMAILS]
    target_count = max(3, min(len(active_students), len(students) // 5))

    for student_index, student in enumerate(active_students[:target_count]):
        await add_attendance(
            db,
            session,
            student,
            minutes_after_start=2 + student_index * 3,
            ip_suffix=150 + (student_index % 80),
            suspicious=(student_index == target_count - 1 and target_count > 4),
        )


def should_attend(student: Student, student_index: int, session_index: int, weak_session: bool) -> bool:
    rate_bucket = stable_bucket(student.email or student.index_number)
    target_counts = (5, 5, 4, 4, 3, 3, 2, 1)
    target = target_counts[rate_bucket % len(target_counts)]

    if weak_session and target < 5:
        target = max(target - 1, 0)

    slot = (session_index + student_index * 2) % CLOSED_SESSIONS_PER_COURSE
    return slot < target


def stable_bucket(value: str) -> int:
    digest = sha256(value.encode("utf-8")).hexdigest()
    return int(digest[:8], 16)


async def add_attendance(
    db: AsyncSession,
    session: Session,
    student: Student,
    *,
    minutes_after_start: int,
    ip_suffix: int,
    suspicious: bool = False,
) -> None:
    check_in_time = datetime.combine(session.date, session.start_time, tzinfo=timezone.utc) + timedelta(
        minutes=minutes_after_start
    )
    token_hash = sha256(f"seed:{session.id}:{student.id}".encode("utf-8")).hexdigest()
    db.add(
        Attendance(
            session_id=session.id,
            student_id=student.id,
            check_in_time=check_in_time,
            ip_address=f"192.168.43.{ip_suffix}",
            user_agent="TestFilesSeed/1.0",
            token_hash=token_hash,
            suspicious=suspicious,
        )
    )


if __name__ == "__main__":
    asyncio.run(main())

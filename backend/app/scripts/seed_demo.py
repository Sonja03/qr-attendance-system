from __future__ import annotations

import asyncio
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from hashlib import sha256

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import Base, SessionLocal, engine
from app.models import ActivityType, Attendance, Course, CourseStudent, Session, SessionStatus, Student, User, UserRole


EMPLOYEE_EMAIL = "profesor@example.edu"
DEMO_DOMAIN = "student.example.edu"


@dataclass(frozen=True)
class DemoStudent:
    first_name: str
    last_name: str
    index_number: str
    email: str
    attendance_rate: float


@dataclass(frozen=True)
class DemoCourse:
    name: str
    code: str
    study_program: str
    study_type: str
    study_year: int
    semester: int
    class_type: str
    group_name: str
    student_emails: tuple[str, ...]
    closed_session_count: int
    has_active_session: bool = False


KEYCLOAK_STUDENTS = (
    DemoStudent("Nevena", "Jovanovic", "DEMO-001", f"nevena.jovanovic@{DEMO_DOMAIN}", 0.95),
    DemoStudent("Jelica", "Vucic", "DEMO-002", f"jelica.vucic@{DEMO_DOMAIN}", 0.72),
    DemoStudent("Sonja", "Galic", "DEMO-003", f"sonja.galic@{DEMO_DOMAIN}", 1.0),
    DemoStudent("Nikolina", "Gataric", "DEMO-004", f"nikolina.gataric@{DEMO_DOMAIN}", 0.68),
    DemoStudent("Mihajlo", "Jojic", "DEMO-005", f"mihajlo.jojic@{DEMO_DOMAIN}", 0.44),
)

EXTRA_STUDENTS = (
    DemoStudent("Ana", "Markovic", "DEMO-006", f"ana.markovic@{DEMO_DOMAIN}", 0.91),
    DemoStudent("Marko", "Petrovic", "DEMO-007", f"marko.petrovic@{DEMO_DOMAIN}", 0.82),
    DemoStudent("Sara", "Ilic", "DEMO-008", f"sara.ilic@{DEMO_DOMAIN}", 0.77),
    DemoStudent("Luka", "Savic", "DEMO-009", f"luka.savic@{DEMO_DOMAIN}", 0.58),
    DemoStudent("Ivana", "Kovacevic", "DEMO-010", f"ivana.kovacevic@{DEMO_DOMAIN}", 0.36),
    DemoStudent("Stefan", "Matic", "DEMO-011", f"stefan.matic@{DEMO_DOMAIN}", 0.88),
    DemoStudent("Milica", "Popovic", "DEMO-012", f"milica.popovic@{DEMO_DOMAIN}", 0.63),
    DemoStudent("David", "Todorovic", "DEMO-013", f"david.todorovic@{DEMO_DOMAIN}", 0.48),
    DemoStudent("Teodora", "Nikolic", "DEMO-014", f"teodora.nikolic@{DEMO_DOMAIN}", 0.93),
    DemoStudent("Vanja", "Stankovic", "DEMO-015", f"vanja.stankovic@{DEMO_DOMAIN}", 0.52),
    DemoStudent("Petar", "Lazic", "DEMO-016", f"petar.lazic@{DEMO_DOMAIN}", 0.74),
    DemoStudent("Maja", "Djuric", "DEMO-017", f"maja.djuric@{DEMO_DOMAIN}", 0.41),
    DemoStudent("Bojan", "Simic", "DEMO-018", f"bojan.simic@{DEMO_DOMAIN}", 0.86),
    DemoStudent("Tamara", "Ristic", "DEMO-019", f"tamara.ristic@{DEMO_DOMAIN}", 0.69),
    DemoStudent("Filip", "Vasic", "DEMO-020", f"filip.vasic@{DEMO_DOMAIN}", 0.57),
)

ALL_STUDENTS = KEYCLOAK_STUDENTS + EXTRA_STUDENTS

DEMO_COURSES = (
    DemoCourse(
        name="Projektovanje informacionih sistema u internet okruzenju",
        code="DEMO-PISIO",
        study_program="Racunarstvo i informatika",
        study_type="Prvi ciklus",
        study_year=3,
        semester=6,
        class_type="Predavanja",
        group_name="G1",
        student_emails=tuple(student.email for student in ALL_STUDENTS[:14]),
        closed_session_count=9,
        has_active_session=True,
    ),
    DemoCourse(
        name="Informacioni sistemi",
        code="DEMO-IS",
        study_program="Racunarstvo i informatika",
        study_type="Prvi ciklus",
        study_year=2,
        semester=4,
        class_type="Auditorne vjezbe",
        group_name="G2",
        student_emails=tuple(student.email for student in (ALL_STUDENTS[0:5] + ALL_STUDENTS[10:20])),
        closed_session_count=8,
    ),
    DemoCourse(
        name="Osnovi racunarske tehnike",
        code="DEMO-ORT",
        study_program="Racunarstvo i informatika",
        study_type="Prvi ciklus",
        study_year=1,
        semester=2,
        class_type="Laboratorijske vjezbe",
        group_name="L1",
        student_emails=tuple(student.email for student in (ALL_STUDENTS[2:10] + ALL_STUDENTS[14:20])),
        closed_session_count=7,
    ),
)


async def main() -> None:
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    async with SessionLocal() as db:
        students = await ensure_students(db)
        await ensure_users(db, students)
        courses = await ensure_courses(db)
        await reset_demo_course_data(db, [course.id for course in courses.values()])
        await link_students(db, courses, students)
        await create_sessions_and_attendance(db, courses, students)
        await db.commit()

    print("Demo seed zavrsen.")
    print(f"Predmeti: {len(DEMO_COURSES)}")
    print(f"Studenti: {len(ALL_STUDENTS)}")
    print("Aktivna demo sesija je na predmetu DEMO-PISIO.")


async def ensure_users(db: AsyncSession, students: dict[str, Student]) -> None:
    await upsert_user(db, EMPLOYEE_EMAIL, "Demo Profesor", UserRole.EMPLOYEE)
    for student in students.values():
        await upsert_user(db, student.email, f"{student.first_name} {student.last_name}", UserRole.STUDENT)


async def upsert_user(db: AsyncSession, email: str, full_name: str, role: UserRole) -> None:
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if user is None:
        db.add(User(email=email, full_name=full_name, role=role))
    else:
        user.full_name = full_name
        user.role = role


async def ensure_students(db: AsyncSession) -> dict[str, Student]:
    students: dict[str, Student] = {}
    for demo_student in ALL_STUDENTS:
        result = await db.execute(select(Student).where(Student.email == demo_student.email))
        student = result.scalars().first()

        if student is None:
            result = await db.execute(select(Student).where(Student.index_number == demo_student.index_number))
            student = result.scalars().first()

        if student is None:
            student = Student(
                first_name=demo_student.first_name,
                last_name=demo_student.last_name,
                index_number=demo_student.index_number,
                email=demo_student.email,
            )
            db.add(student)
            await db.flush()
        elif student.index_number.startswith("DEMO-"):
            student.first_name = demo_student.first_name
            student.last_name = demo_student.last_name
            student.email = demo_student.email

        students[demo_student.email] = student

    return students


async def ensure_courses(db: AsyncSession) -> dict[str, Course]:
    courses: dict[str, Course] = {}
    for demo_course in DEMO_COURSES:
        result = await db.execute(
            select(Course).where(Course.code == demo_course.code, Course.employee_email == EMPLOYEE_EMAIL)
        )
        course = result.scalars().first()
        if course is None:
            course = Course(employee_email=EMPLOYEE_EMAIL, **course_payload(demo_course))
            db.add(course)
            await db.flush()
        else:
            for key, value in course_payload(demo_course).items():
                setattr(course, key, value)

        courses[demo_course.code] = course

    return courses


def course_payload(demo_course: DemoCourse) -> dict:
    return {
        "name": demo_course.name,
        "code": demo_course.code,
        "study_program": demo_course.study_program,
        "study_type": demo_course.study_type,
        "study_year": demo_course.study_year,
        "semester": demo_course.semester,
        "class_type": demo_course.class_type,
        "group_name": demo_course.group_name,
    }


async def reset_demo_course_data(db: AsyncSession, course_ids: list[int]) -> None:
    session_ids = select(Session.id).where(Session.course_id.in_(course_ids))
    await db.execute(delete(Attendance).where(Attendance.session_id.in_(session_ids)))
    await db.execute(delete(Session).where(Session.course_id.in_(course_ids)))
    await db.execute(delete(CourseStudent).where(CourseStudent.course_id.in_(course_ids)))
    await db.flush()


async def link_students(db: AsyncSession, courses: dict[str, Course], students: dict[str, Student]) -> None:
    for demo_course in DEMO_COURSES:
        course = courses[demo_course.code]
        for email in demo_course.student_emails:
            student = students[email]
            db.add(CourseStudent(course_id=course.id, student_id=student.id))
    await db.flush()


async def create_sessions_and_attendance(
    db: AsyncSession,
    courses: dict[str, Course],
    students: dict[str, Student],
) -> None:
    today = date.today()
    for course_index, demo_course in enumerate(DEMO_COURSES):
        course = courses[demo_course.code]
        course_students = [students[email] for email in demo_course.student_emails]
        first_session_date = today - timedelta(days=7 * demo_course.closed_session_count + 7)

        for session_index in range(demo_course.closed_session_count):
            session_date = first_session_date + timedelta(days=session_index * 7)
            session = Session(
                course_id=course.id,
                activity_type=session_activity(session_index),
                date=session_date,
                start_time=time(9 + (session_index % 3) * 2, 15),
                end_time=time(10 + (session_index % 3) * 2, 45),
                group_number=(course_index % 2) + 1,
                status=SessionStatus.CLOSED,
                created_by_email=EMPLOYEE_EMAIL,
            )
            db.add(session)
            await db.flush()
            await create_attendance_for_closed_session(
                db,
                session,
                course_students,
                session_index,
                demo_course.closed_session_count,
            )

        if demo_course.has_active_session:
            active_session = Session(
                course_id=course.id,
                activity_type=ActivityType.LAB_EXERCISES,
                date=today,
                start_time=time(12, 15),
                end_time=time(13, 45),
                group_number=1,
                status=SessionStatus.ACTIVE,
                created_by_email=EMPLOYEE_EMAIL,
            )
            db.add(active_session)
            await db.flush()
            await create_active_session_demo_attendance(db, active_session, course_students)


def session_activity(session_index: int) -> ActivityType:
    activities = (
        ActivityType.LECTURE,
        ActivityType.AUDITORY_EXERCISES,
        ActivityType.LAB_EXERCISES,
    )
    return activities[session_index % len(activities)]


async def create_attendance_for_closed_session(
    db: AsyncSession,
    session: Session,
    students: list[Student],
    session_index: int,
    total_sessions: int,
) -> None:
    for student_index, student in enumerate(students):
        rate = attendance_rate_for(student.email)
        target_count = round(rate * total_sessions)
        deterministic_slot = (session_index + student_index * 2) % total_sessions
        if deterministic_slot >= target_count:
            continue

        await add_attendance(
            db,
            session,
            student,
            minutes_after_start=5 + (student_index % 25),
            ip_suffix=20 + (student_index % 80),
            suspicious=(student_index == len(students) - 1 and session_index % 4 == 0),
        )


async def create_active_session_demo_attendance(
    db: AsyncSession,
    session: Session,
    students: list[Student],
) -> None:
    # Ne evidentiramo Keycloak demo studente unaprijed, da se mogu koristiti za live QR demo.
    live_demo_emails = {student.email for student in KEYCLOAK_STUDENTS}
    already_present = [student for student in students if student.email not in live_demo_emails][:4]
    for index, student in enumerate(already_present):
        await add_attendance(
            db,
            session,
            student,
            minutes_after_start=3 + index * 4,
            ip_suffix=100 + index,
            suspicious=(index == 3),
        )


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
    token_hash = sha256(f"demo:{session.id}:{student.id}".encode("utf-8")).hexdigest()
    db.add(
        Attendance(
            session_id=session.id,
            student_id=student.id,
            check_in_time=check_in_time,
            ip_address=f"192.168.43.{ip_suffix}",
            user_agent="DemoSeed/1.0",
            token_hash=token_hash,
            suspicious=suspicious,
        )
    )


def attendance_rate_for(email: str) -> float:
    for student in ALL_STUDENTS:
        if student.email == email:
            return student.attendance_rate
    return 0.75


if __name__ == "__main__":
    asyncio.run(main())

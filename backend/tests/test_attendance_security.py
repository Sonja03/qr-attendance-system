from __future__ import annotations

import asyncio
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, time, timedelta, timezone

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import get_settings
from app.database import Base, get_db
from app.main import app
from app.models import ActivityType, Attendance, Course, CourseStudent, Session, SessionStatus, Student
from app.security.qr_token import QR_TOKEN_ALGORITHM, QR_TOKEN_TYPE, generate_attendance_qr_token


@pytest.fixture()
def test_db(tmp_path):
    db_path = tmp_path / "attendance_test.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_path}", echo=False)
    session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    get_settings().jwt_secret = "test-secret-for-attendance-security-tests"

    async def prepare_database():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

    asyncio.run(prepare_database())

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    yield session_factory

    app.dependency_overrides.pop(get_db, None)

    async def dispose_database():
        await engine.dispose()

    asyncio.run(dispose_database())


@pytest.fixture()
def client(test_db):
    return TestClient(app)


async def _seed_course_session_students(
    session_factory,
    *,
    active: bool = True,
    linked_students: int = 1,
    extra_student: bool = False,
):
    async with session_factory() as db:
        course = Course(
            name="Test predmet",
            code="TP-101",
            study_program="Racunarstvo",
            study_type="Osnovne studije",
            study_year=1,
            semester=1,
            class_type="LECTURE",
            group_name="G1",
            employee_email="nastavnik@example.edu",
        )
        db.add(course)
        await db.flush()

        students = []
        for index in range(linked_students):
            student = Student(
                first_name=f"Student{index}",
                last_name="Test",
                index_number=f"RA-{index}",
                email=f"student{index}@example.edu",
            )
            db.add(student)
            await db.flush()
            db.add(CourseStudent(course_id=course.id, student_id=student.id))
            students.append(student)

        outsider = None
        if extra_student:
            outsider = Student(
                first_name="Van",
                last_name="Predmeta",
                index_number="RA-999",
                email="outsider@example.edu",
            )
            db.add(outsider)
            await db.flush()

        session = Session(
            course_id=course.id,
            activity_type=ActivityType.LECTURE,
            date=date.today(),
            start_time=time(9, 0),
            end_time=time(10, 0),
            group_number=1,
            status=SessionStatus.ACTIVE if active else SessionStatus.CLOSED,
            created_by_email="nastavnik@example.edu",
        )
        db.add(session)
        await db.commit()

        return {
            "course_id": course.id,
            "session_id": session.id,
            "student_emails": [student.email for student in students],
            "outsider_email": outsider.email if outsider else None,
        }


def _valid_token(session_id: int, course_id: int) -> str:
    settings = get_settings()
    return generate_attendance_qr_token(session_id, course_id, 300, settings.jwt_secret)


def _expired_token(session_id: int, course_id: int) -> str:
    settings = get_settings()
    payload = {
        "session_id": session_id,
        "course_id": course_id,
        "type": QR_TOKEN_TYPE,
        "nonce": "expired-test",
        "exp": datetime.now(timezone.utc) - timedelta(minutes=1),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=QR_TOKEN_ALGORITHM)


def _wrong_type_token(session_id: int, course_id: int) -> str:
    settings = get_settings()
    payload = {
        "session_id": session_id,
        "course_id": course_id,
        "type": "not_attendance_qr",
        "nonce": "wrong-type-test",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=QR_TOKEN_ALGORITHM)


async def _attendance_count(session_factory, session_id: int) -> int:
    async with session_factory() as db:
        result = await db.execute(select(func.count()).select_from(Attendance).where(Attendance.session_id == session_id))
        return result.scalar_one()


def test_valid_check_in_creates_attendance(client, test_db):
    data = asyncio.run(_seed_course_session_students(test_db))
    response = client.post(
        "/attendance/check-in",
        json={
            "token": _valid_token(data["session_id"], data["course_id"]),
            "student_email": data["student_emails"][0],
        },
    )

    assert response.status_code == 201
    assert response.json()["session_id"] == data["session_id"]
    assert asyncio.run(_attendance_count(test_db, data["session_id"])) == 1


def test_duplicate_check_in_returns_conflict(client, test_db):
    data = asyncio.run(_seed_course_session_students(test_db))
    payload = {
        "token": _valid_token(data["session_id"], data["course_id"]),
        "student_email": data["student_emails"][0],
    }

    first_response = client.post("/attendance/check-in", json=payload)
    second_response = client.post("/attendance/check-in", json=payload)

    assert first_response.status_code == 201
    assert second_response.status_code == 409
    assert asyncio.run(_attendance_count(test_db, data["session_id"])) == 1


def test_student_not_on_course_returns_forbidden(client, test_db):
    data = asyncio.run(_seed_course_session_students(test_db, extra_student=True))
    response = client.post(
        "/attendance/check-in",
        json={
            "token": _valid_token(data["session_id"], data["course_id"]),
            "student_email": data["outsider_email"],
        },
    )

    assert response.status_code == 403
    assert asyncio.run(_attendance_count(test_db, data["session_id"])) == 0


def test_check_in_after_session_close_returns_bad_request(client, test_db):
    data = asyncio.run(_seed_course_session_students(test_db, active=True))
    token = _valid_token(data["session_id"], data["course_id"])

    close_response = client.post(f"/sessions/{data['session_id']}/close")
    check_in_response = client.post(
        "/attendance/check-in",
        json={"token": token, "student_email": data["student_emails"][0]},
    )

    assert close_response.status_code == 200
    assert check_in_response.status_code == 400
    assert asyncio.run(_attendance_count(test_db, data["session_id"])) == 0


def test_expired_qr_token_returns_unauthorized(client, test_db):
    data = asyncio.run(_seed_course_session_students(test_db))
    response = client.post(
        "/attendance/check-in",
        json={
            "token": _expired_token(data["session_id"], data["course_id"]),
            "student_email": data["student_emails"][0],
        },
    )

    assert response.status_code == 401
    assert asyncio.run(_attendance_count(test_db, data["session_id"])) == 0


def test_active_session_qr_uses_https_scan_url(client, test_db):
    data = asyncio.run(_seed_course_session_students(test_db))
    settings = get_settings()
    settings.frontend_url = "http://example.test:5173"

    response = client.get(f"/sessions/{data['session_id']}/qr")

    assert response.status_code == 200
    assert response.json()["scan_url"].startswith("https://example.test:5173/scan?")


def test_invalid_token_returns_unauthorized(client):
    response = client.post(
        "/attendance/check-in",
        json={"token": "invalid.token.value", "student_email": "student@example.edu"},
    )

    assert response.status_code == 401


def test_wrong_token_type_returns_unauthorized(client, test_db):
    data = asyncio.run(_seed_course_session_students(test_db))
    response = client.post(
        "/attendance/check-in",
        json={
            "token": _wrong_type_token(data["session_id"], data["course_id"]),
            "student_email": data["student_emails"][0],
        },
    )

    assert response.status_code == 401
    assert asyncio.run(_attendance_count(test_db, data["session_id"])) == 0


def test_many_simultaneous_unique_check_ins(client, test_db):
    data = asyncio.run(_seed_course_session_students(test_db, linked_students=20))

    def check_in(student_email: str) -> int:
        response = client.post(
            "/attendance/check-in",
            json={
                "token": _valid_token(data["session_id"], data["course_id"]),
                "student_email": student_email,
            },
        )
        return response.status_code

    with ThreadPoolExecutor(max_workers=8) as executor:
        statuses = list(executor.map(check_in, data["student_emails"]))

    assert statuses.count(201) == len(data["student_emails"])
    assert asyncio.run(_attendance_count(test_db, data["session_id"])) == len(data["student_emails"])


def test_simultaneous_duplicate_check_ins_create_single_attendance(client, test_db):
    data = asyncio.run(_seed_course_session_students(test_db))
    student_email = data["student_emails"][0]

    def check_in() -> int:
        response = client.post(
            "/attendance/check-in",
            json={
                "token": _valid_token(data["session_id"], data["course_id"]),
                "student_email": student_email,
            },
        )
        return response.status_code

    with ThreadPoolExecutor(max_workers=5) as executor:
        statuses = list(executor.map(lambda _: check_in(), range(5)))

    assert statuses.count(201) == 1
    assert all(status_code in {201, 409} for status_code in statuses)
    assert asyncio.run(_attendance_count(test_db, data["session_id"])) == 1


def test_delete_missing_attendance_returns_not_found(client):
    response = client.delete("/attendance/999999")

    assert response.status_code == 404

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.auth.keycloak import _build_user
from app.config import get_settings
from app.main import app


@pytest.fixture(autouse=True)
def reset_auth_settings():
    settings = get_settings()
    original_auth_enabled = settings.auth_enabled
    original_client_id = settings.keycloak_client_id
    settings.auth_enabled = False
    settings.keycloak_client_id = "attendance-frontend"
    yield
    settings.auth_enabled = original_auth_enabled
    settings.keycloak_client_id = original_client_id


def test_auth_me_returns_demo_user_when_auth_disabled():
    client = TestClient(app)

    response = client.get("/auth/me")

    assert response.status_code == 200
    data = response.json()
    assert data["auth_enabled"] is False
    assert data["is_employee"] is True
    assert data["is_student"] is False


def test_auth_me_rejects_invalid_token_when_auth_enabled():
    settings = get_settings()
    settings.auth_enabled = True
    client = TestClient(app)

    response = client.get("/auth/me", headers={"Authorization": "Bearer invalid.token.value"})

    assert response.status_code == 401


def test_role_mapping_detects_employee_and_student_roles():
    employee = _build_user(
        {
            "email": "teacher@example.edu",
            "realm_access": {"roles": ["teacher"]},
            "resource_access": {},
        }
    )
    student = _build_user(
        {
            "preferred_username": "student@example.edu",
            "realm_access": {"roles": []},
            "resource_access": {"attendance-frontend": {"roles": ["student"]}},
        }
    )

    assert employee.is_employee is True
    assert employee.is_student is False
    assert student.is_employee is False
    assert student.is_student is True

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, EmailStr

from app.auth.keycloak import CurrentUser, get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])


class CurrentUserResponse(BaseModel):
    email: EmailStr
    roles: list[str]
    is_employee: bool
    is_student: bool
    auth_enabled: bool
    message: str | None = None


@router.get("/me", response_model=CurrentUserResponse)
async def read_current_user(current_user: CurrentUser = Depends(get_current_user)) -> CurrentUserResponse:
    return CurrentUserResponse(
        email=current_user.email,
        roles=current_user.roles,
        is_employee=current_user.is_employee,
        is_student=current_user.is_student,
        auth_enabled=current_user.auth_enabled,
        message=current_user.message,
    )

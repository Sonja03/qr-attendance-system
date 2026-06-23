from __future__ import annotations

from dataclasses import dataclass

import jwt
from fastapi import Depends, Header, HTTPException, status
from jwt import PyJWKClient

from app.config import get_settings

EMPLOYEE_ROLES = {"employee", "teacher", "assistant", "demonstrator"}
STUDENT_ROLES = {"student"}


@dataclass
class CurrentUser:
    email: str
    roles: list[str]
    is_employee: bool
    is_student: bool
    auth_enabled: bool = True
    message: str | None = None


def _issuer() -> str:
    settings = get_settings()
    return settings.keycloak_issuer or f"{settings.keycloak_url.rstrip('/')}/realms/{settings.keycloak_realm}"


def _jwks_url() -> str:
    settings = get_settings()
    return settings.keycloak_jwks_url or f"{_issuer()}/protocol/openid-connect/certs"


def _extract_roles(claims: dict) -> list[str]:
    settings = get_settings()
    roles: set[str] = set(claims.get("realm_access", {}).get("roles", []))
    client_roles = claims.get("resource_access", {}).get(settings.keycloak_client_id, {}).get("roles", [])
    roles.update(client_roles)
    return sorted(roles)


def _build_user(claims: dict, *, auth_enabled: bool = True, message: str | None = None) -> CurrentUser:
    email = claims.get("email") or claims.get("preferred_username")
    if not email:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token ne sadrzi email korisnika.")

    roles = _extract_roles(claims)
    role_names = {role.lower() for role in roles}
    return CurrentUser(
        email=str(email).lower(),
        roles=roles,
        is_employee=bool(role_names & EMPLOYEE_ROLES),
        is_student=bool(role_names & STUDENT_ROLES),
        auth_enabled=auth_enabled,
        message=message,
    )


def _decode_keycloak_token(token: str) -> dict:
    settings = get_settings()
    try:
        jwks_client = PyJWKClient(_jwks_url())
        signing_key = jwks_client.get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            issuer=_issuer(),
            options={"verify_aud": False},
        )
    except (jwt.PyJWTError, jwt.PyJWKClientError) as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Access token nije validan.") from exc

    audience = claims.get("aud")
    authorized_party = claims.get("azp")
    resource_roles = claims.get("resource_access", {}).get(settings.keycloak_client_id)
    if audience and isinstance(audience, str):
        audience = [audience]
    if settings.keycloak_client_id not in (audience or []) and authorized_party != settings.keycloak_client_id and not resource_roles:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token nije izdat za ovu aplikaciju.")

    return claims


def demo_user() -> CurrentUser:
    return CurrentUser(
        email="demo.employee@example.edu",
        roles=["employee"],
        is_employee=True,
        is_student=False,
        auth_enabled=False,
        message="Auth je iskljucen za lokalni demo.",
    )


async def get_optional_current_user(authorization: str | None = Header(default=None)) -> CurrentUser | None:
    settings = get_settings()
    if not settings.auth_enabled:
        return None

    if not authorization:
        return None

    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Nedostaje Bearer token.")

    return _build_user(_decode_keycloak_token(token))


async def get_current_user(authorization: str | None = Header(default=None)) -> CurrentUser:
    settings = get_settings()
    if not settings.auth_enabled:
        return demo_user()

    user = await get_optional_current_user(authorization)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Nedostaje Bearer token.")
    return user


async def require_employee(current_user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    if not current_user.is_employee:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Potrebna je employee rola.")
    return current_user


async def require_student(current_user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    if not current_user.is_student:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Potrebna je student rola.")
    return current_user

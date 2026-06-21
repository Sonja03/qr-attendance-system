"""
Router za upload evidencionih listi studenata (.xlsx / .csv).
"""
from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas import CourseInfo, UploadResponse
from app.services import course_service
from app.services.file_parser import SUPPORTED_EXTENSIONS, get_file_extension, parse_attendance_list

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/upload", tags=["upload"])

# Auth (JWT) jos nije implementiran - dok ne bude, koristimo dummy email zaposlenog.
DUMMY_EMPLOYEE_EMAIL = "test@etf.unibl.org"


@router.post(
    "/attendance-list",
    response_model=UploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_attendance_list(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
) -> UploadResponse:
    filename = file.filename or ""
    extension = get_file_extension(filename)

    if extension not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Nepodrzan format fajla '{extension or filename}'. "
                f"Dozvoljeni formati su: {', '.join(SUPPORTED_EXTENSIONS)}."
            ),
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Fajl je prazan.")

    try:
        parsed_list = parse_attendance_list(filename, file_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001 - neocekivana greska pri parsiranju fajla
        logger.exception("Neocekivana greska pri parsiranju fajla '%s'", filename)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Fajl nije moguce parsirati. Provjerite da li format odgovara ocekivanom sablonu.",
        ) from exc

    # employee_email ce dolaziti iz JWT tokena kada auth bude implementiran.
    employee_email = DUMMY_EMPLOYEE_EMAIL

    try:
        course, _ = await course_service.get_or_create_course(db, parsed_list.metadata, employee_email)
        new_students, existing_students = await course_service.sync_students_with_course(
            db, course, parsed_list.students
        )
        await db.commit()
    except Exception as exc:
        await db.rollback()
        logger.exception("Neocekivana greska pri upisu evidencione liste u bazu")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Doslo je do greske prilikom upisa podataka u bazu.",
        ) from exc

    return UploadResponse(
        message="Lista uspješno uploadovana",
        course=CourseInfo.model_validate(course),
        students_count=new_students + existing_students,
        new_students=new_students,
        existing_students=existing_students,
    )

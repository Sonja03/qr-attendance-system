from __future__ import annotations

from datetime import date, datetime, time

from pydantic import BaseModel, ConfigDict, EmailStr

from app.models import ActivityType, SessionStatus, UserRole


class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    role: UserRole


class UserCreate(UserBase):
    pass


class UserRead(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class CourseBase(BaseModel):
    name: str
    code: str
    study_program: str
    study_type: str
    study_year: int
    semester: int
    class_type: str
    group_name: str | None = None
    employee_email: EmailStr


class CourseCreate(CourseBase):
    pass


class CourseRead(CourseBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class StudentBase(BaseModel):
    first_name: str
    last_name: str
    index_number: str
    email: EmailStr


class StudentCreate(StudentBase):
    pass


class StudentRead(StudentBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class CourseStudentBase(BaseModel):
    course_id: int
    student_id: int


class CourseStudentCreate(CourseStudentBase):
    pass


class CourseStudentRead(CourseStudentBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class SessionBase(BaseModel):
    course_id: int
    activity_type: ActivityType
    date: date
    start_time: time
    end_time: time
    group_number: int | None = None
    created_by_email: EmailStr


class SessionCreate(SessionBase):
    pass


class SessionRead(SessionBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: SessionStatus
    created_at: datetime


class SessionQrTokenRead(BaseModel):
    token: str
    scan_url: str
    expires_in: int
    session_id: int
    course_id: int


class AttendanceBase(BaseModel):
    session_id: int
    student_id: int
    check_in_time: datetime
    ip_address: str | None = None
    user_agent: str | None = None
    token_hash: str
    suspicious: bool = False


class AttendanceCreate(AttendanceBase):
    pass


class AttendanceRead(AttendanceBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class AttendanceCheckInRequest(BaseModel):
    token: str
    student_email: EmailStr


class AttendanceCheckInResponse(BaseModel):
    message: str
    attendance_id: int
    session_id: int
    course_id: int
    student_email: EmailStr
    check_in_time: datetime


class SessionAttendanceItem(BaseModel):
    attendance_id: int
    session_id: int
    student_id: int
    first_name: str
    last_name: str
    index_number: str
    email: EmailStr
    check_in_time: datetime
    ip_address: str | None = None
    user_agent: str | None = None
    suspicious: bool


class SessionAttendanceDashboard(BaseModel):
    session_id: int
    course_id: int
    course_name: str
    course_code: str
    session_status: SessionStatus
    total_attendance: int
    attendances: list[SessionAttendanceItem]


class AttendanceDeleteResponse(BaseModel):
    message: str
    deleted_attendance_id: int
    session_id: int
    student_id: int
    student_email: EmailStr


class StudentInfo(BaseModel):
    first_name: str
    last_name: str
    index_number: str
    email: EmailStr


class CourseInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    code: str
    study_program: str
    study_year: int
    semester: int
    class_type: str
    group_name: str | None = None


class UploadResponse(BaseModel):
    message: str
    course: CourseInfo
    students_count: int
    new_students: int
    existing_students: int


class StudentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    first_name: str
    last_name: str
    index_number: str
    email: EmailStr

import keycloak from "../keycloak";

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const API_BASE_URL = (configuredApiUrl || window.location.origin).replace(/\/$/, "");

function authHeaders() {
  return keycloak?.token ? { Authorization: `Bearer ${keycloak.token}` } : {};
}

// In-memory "baza" predmeta na frontendu - zamjena za localStorage (ne radi u
// ovom okruzenju) i za /api/courses (endpoint jos ne postoji na backendu).
// Zivi samo dok je stranica otvorena - gubi se na refresh.
let coursesStore = [];

export const CLASS_TYPE_LABELS = {
  LECTURE: "Predavanja",
  AUDITORY_EXERCISES: "Vježbe",
  LAB_EXERCISES: "Laboratorijske vježbe",
};

const SESSION_STATUS_LABELS = {
  CREATED: "Kreirana",
  ACTIVE: "Aktivna",
  CLOSED: "Zatvorena",
};

// Prag prisustva - dolazi iz konfiguracije (.env), ne hardkoduje se u komponentama.
// Zadana vrijednost odgovara default-u backend ATTENDANCE_THRESHOLD podesavanja
// (vidi backend/app/config.py) jer ta vrijednost nije jos izlozena kroz API.
export const ATTENDANCE_THRESHOLD = Number(import.meta.env.VITE_ATTENDANCE_THRESHOLD) || 0.8;

export function formatClassType(classType) {
  return CLASS_TYPE_LABELS[classType] || classType;
}

export function formatSessionStatus(status) {
  return SESSION_STATUS_LABELS[status] || status;
}

async function request(url, options) {
  const mergedOptions = {
    ...options,
    headers: { ...authHeaders(), ...options?.headers },
  };

  let response;
  try {
    response = await fetch(url, mergedOptions);
  } catch {
    throw new Error(
      "Neuspješna konekcija sa serverom. Provjerite da li je backend pokrenut na " + API_BASE_URL + "."
    );
  }

  if (!response.ok) {
    let detail = "Greška prilikom komunikacije sa serverom.";
    try {
      const errorData = await response.json();
      detail = errorData.detail || detail;
    } catch {
      // odgovor nije JSON, koristi default poruku
    }
    const error = new Error(detail);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

// Backend rute za sesije nemaju "/api" prefiks (vidi backend/app/main.py i
// backend/app/routers/sessions.py) - za razliku od /api/courses.
export function createSession(courseId, activityType, date, startTime, endTime, groupNumber, createdByEmail) {
  return request(`${API_BASE_URL}/sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      course_id: courseId,
      activity_type: activityType,
      date,
      start_time: startTime,
      end_time: endTime,
      group_number: groupNumber,
      created_by_email: createdByEmail,
    }),
  });
}

export function activateSession(sessionId) {
  return request(`${API_BASE_URL}/sessions/${sessionId}/activate`, { method: "POST" });
}

export function closeSession(sessionId) {
  return request(`${API_BASE_URL}/sessions/${sessionId}/close`, { method: "POST" });
}

// Backend rute za sesije nemaju "/api" prefiks - vidi komentar uz createSession.
export function getCourseSessions(courseId) {
  return request(`${API_BASE_URL}/courses/${courseId}/sessions`);
}

export function getSession(sessionId) {
  return request(`${API_BASE_URL}/sessions/${sessionId}`);
}

export function getQrToken(sessionId) {
  return request(`${API_BASE_URL}/sessions/${sessionId}/qr`, {
    headers: {
      "X-Frontend-Origin": window.location.origin,
    },
  });
}

export function checkIn(token, studentEmail) {
  return request(`${API_BASE_URL}/attendance/check-in`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, student_email: studentEmail }),
  });
}

export function getSessionAttendance(sessionId) {
  return request(`${API_BASE_URL}/sessions/${sessionId}/attendance`);
}

export function deleteAttendance(attendanceId) {
  return request(`${API_BASE_URL}/attendance/${attendanceId}`, { method: "DELETE" });
}

export async function uploadAttendanceList(file) {
  const formData = new FormData();
  formData.append("file", file);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/upload/attendance-list`, {
      method: "POST",
      headers: authHeaders(),
      body: formData,
    });
  } catch {
    throw new Error(
      "Neuspješna konekcija sa serverom. Provjerite da li je backend pokrenut na " + API_BASE_URL + "."
    );
  }

  if (!response.ok) {
    let detail = "Greška prilikom uploada fajla.";
    try {
      const errorData = await response.json();
      detail = errorData.detail || detail;
    } catch {
      // odgovor nije JSON, koristi default poruku
    }
    throw new Error(detail);
  }

  return response.json();
}

export function getCourses() {
  return coursesStore;
}

// Za razliku od getCourses() (in-memory store popunjen iz upload-a u trenutnoj
// sesiji), ovo zove pravi /api/courses endpoint i vraca sve predmete iz baze.
export function getAllCourses() {
  return request(`${API_BASE_URL}/api/courses`);
}

export function getCourse(id) {
  return request(`${API_BASE_URL}/api/courses/${id}`);
}

export function addCourse(course) {
  if (!course) return coursesStore;

  const postoji = coursesStore.some((c) => c.id === course.id);
  coursesStore = postoji ? coursesStore : [...coursesStore, course];
  return coursesStore;
}

export function getCourseDetails(id) {
  return coursesStore.find((c) => String(c.id) === String(id)) || null;
}

export async function getCourseStudents(id) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/courses/${id}/students`, {
      headers: authHeaders(),
    });
    if (!response.ok) {
      return [];
    }
    return await response.json();
  } catch {
    return [];
  }
}

const API_BASE_URL = "http://localhost:8000";

// In-memory "baza" predmeta na frontendu - zamjena za localStorage (ne radi u
// ovom okruzenju) i za /api/courses (endpoint jos ne postoji na backendu).
// Zivi samo dok je stranica otvorena - gubi se na refresh.
let coursesStore = [];

const CLASS_TYPE_LABELS = {
  LECTURE: "Predavanja",
  AUDITORY_EXERCISES: "Vježbe",
  LAB_EXERCISES: "Laboratorijske vježbe",
};

export function formatClassType(classType) {
  return CLASS_TYPE_LABELS[classType] || classType;
}

export async function uploadAttendanceList(file) {
  const formData = new FormData();
  formData.append("file", file);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/upload/attendance-list`, {
      method: "POST",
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
    const response = await fetch(`${API_BASE_URL}/api/courses/${id}/students`);
    if (!response.ok) {
      return [];
    }
    return await response.json();
  } catch {
    return [];
  }
}

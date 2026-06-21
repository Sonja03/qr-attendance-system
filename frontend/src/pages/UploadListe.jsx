import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { uploadAttendanceList, addCourse, formatClassType } from "../api/api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorMessage from "../components/ErrorMessage";
import SuccessMessage from "../components/SuccessMessage";

function UploadListe() {
  const navigate = useNavigate();

  const [fajl, setFajl] = useState(null);
  const [ucitavanje, setUcitavanje] = useState(false);
  const [greska, setGreska] = useState(null);
  const [rezultat, setRezultat] = useState(null);

  const handleUpload = async () => {
    if (!fajl) {
      setGreska("Izaberite fajl prije uploada.");
      return;
    }

    setGreska(null);
    setUcitavanje(true);

    try {
      const response = await uploadAttendanceList(fajl);
      addCourse(response.course);
      setRezultat(response);
    } catch (err) {
      setGreska(err.message || "Greška prilikom uploada fajla.");
    } finally {
      setUcitavanje(false);
    }
  };

  const handleNoviUpload = () => {
    setFajl(null);
    setGreska(null);
    setRezultat(null);
  };

  if (rezultat) {
    const { course, students_count } = rezultat;

    return (
      <div>
        <h1 className="page-title mb-6">Upload evidencione liste</h1>

        <div className="max-w-md">
          <SuccessMessage message={rezultat.message}>
            <p className="text-sm text-[var(--color-text)] mb-1">
              Predmet: <span className="font-semibold">{course.name}</span> ({course.code})
            </p>
            <p className="text-sm text-[var(--color-text)] mb-1">
              {course.study_program} · {course.study_year}. godina · {course.semester}. semestar
            </p>
            <p className="text-sm text-[var(--color-text)] mb-1">
              {formatClassType(course.class_type)}
              {course.group_name ? ` · Grupa ${course.group_name}` : ""}
            </p>
            <p className="text-sm text-[var(--color-text)]">Broj studenata: {students_count}</p>
          </SuccessMessage>

          <div className="flex flex-wrap gap-3 mt-4">
            <button onClick={() => navigate(`/predmeti/${course.id}`)} className="btn-primary">
              Idi na predmet
            </button>
            <button onClick={handleNoviUpload} className="btn-secondary">
              Upload novi predmet
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="page-title mb-6">Upload evidencione liste</h1>

      <div className="card p-6 max-w-md">
        <label className="field-label">Izaberi fajl</label>
        <input
          type="file"
          accept=".xlsx,.csv"
          onChange={(e) => setFajl(e.target.files[0] || null)}
          disabled={ucitavanje}
          className="input-field mb-2 cursor-pointer file:mr-4 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-[var(--color-accent)] file:text-white file:font-medium file:cursor-pointer hover:file:bg-[var(--color-accent-dark)]"
        />
        <p className="text-xs text-[var(--color-text-secondary)] mb-4">
          Očekivani format: .xlsx ili .csv, sa kolonama ime, prezime, broj indeksa i email.
        </p>

        {ucitavanje && <LoadingSpinner label="Upload u toku..." />}
        {greska && !ucitavanje && <ErrorMessage message={greska} />}

        <button
          onClick={handleUpload}
          disabled={ucitavanje || !fajl}
          className="btn-primary mt-4 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
        >
          Uploaduj
        </button>
      </div>
    </div>
  );
}

export default UploadListe;

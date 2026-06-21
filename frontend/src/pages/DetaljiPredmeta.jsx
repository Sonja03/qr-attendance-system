import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import { getCourseDetails, getCourseStudents, formatClassType } from "../api/api";
import LoadingSpinner from "../components/LoadingSpinner";

function DetaljiPredmeta() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [predmet, setPredmet] = useState(null);
  const [studenti, setStudenti] = useState([]);
  const [ucitavanjeStudenata, setUcitavanjeStudenata] = useState(true);

  useEffect(() => {
    setPredmet(getCourseDetails(id));

    let aktivno = true;
    setUcitavanjeStudenata(true);

    getCourseStudents(id).then((podaci) => {
      if (aktivno) {
        setStudenti(podaci);
        setUcitavanjeStudenata(false);
      }
    });

    return () => {
      aktivno = false;
    };
  }, [id]);

  if (!predmet) {
    return (
      <div>
        <h1 className="page-title mb-1">Predmet nije pronađen</h1>
        <p className="text-[var(--color-text-secondary)] mb-6">ID predmeta: {id}</p>
        <button onClick={() => navigate("/predmeti")} className="btn-secondary">
          Nazad
        </button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="page-title mb-1">{predmet.name}</h1>
      <p className="text-[var(--color-text-secondary)] mb-6">Šifra: {predmet.code}</p>

      <div className="card p-6 mb-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <p className="text-sm text-[var(--color-text-secondary)]">Studijski program</p>
          <p className="font-semibold text-[var(--color-text)]">{predmet.study_program}</p>
        </div>
        <div>
          <p className="text-sm text-[var(--color-text-secondary)]">Godina / Semestar</p>
          <p className="font-semibold text-[var(--color-text)]">
            {predmet.study_year}. godina, {predmet.semester}. semestar
          </p>
        </div>
        <div>
          <p className="text-sm text-[var(--color-text-secondary)]">Tip nastave</p>
          <p className="font-semibold text-[var(--color-text)]">
            {formatClassType(predmet.class_type)}
            {predmet.group_name ? ` (Grupa ${predmet.group_name})` : ""}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-6">
        <button onClick={() => navigate("/predmeti")} className="btn-secondary">
          Nazad
        </button>
        <button onClick={() => navigate(`/predmeti/${id}/upload`)} className="btn-primary">
          Upload liste
        </button>
        <button onClick={() => navigate(`/predmeti/${id}/sesija/nova`)} className="btn-primary">
          Kreiraj sesiju
        </button>
      </div>

      {ucitavanjeStudenata ? (
        <LoadingSpinner label="Učitavanje studenata..." />
      ) : studenti.length === 0 ? (
        <div className="empty-state">Nema studenata za prikaz.</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--color-primary)] text-white">
              <tr>
                <th className="px-4 py-3 font-semibold">Ime</th>
                <th className="px-4 py-3 font-semibold">Prezime</th>
                <th className="px-4 py-3 font-semibold">Broj indeksa</th>
                <th className="px-4 py-3 font-semibold">Email</th>
              </tr>
            </thead>
            <tbody>
              {studenti.map((s, i) => (
                <tr
                  key={s.index_number}
                  className={`border-t border-slate-100 transition-colors hover:bg-blue-50 ${
                    i % 2 === 1 ? "bg-slate-50/70" : ""
                  }`}
                >
                  <td className="px-4 py-3">{s.first_name}</td>
                  <td className="px-4 py-3">{s.last_name}</td>
                  <td className="px-4 py-3">{s.index_number}</td>
                  <td className="px-4 py-3">{s.email}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default DetaljiPredmeta;

import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import {
  activateSession,
  getCourse,
  getCourseSessions,
  getCourseStudents,
  formatClassType,
  formatSessionStatus,
} from "../api/api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorMessage from "../components/ErrorMessage";

function formatTime(value) {
  return value ? value.slice(0, 5) : "";
}

function sessionBadgeClass(status) {
  if (status === "ACTIVE") {
    return "bg-pink-50 text-pink-700";
  }
  if (status === "CLOSED") {
    return "bg-rose-50 text-rose-500";
  }
  return "bg-fuchsia-50 text-fuchsia-700";
}

function DetaljiPredmeta() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [predmet, setPredmet] = useState(null);
  const [studenti, setStudenti] = useState([]);
  const [sesije, setSesije] = useState([]);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState(null);
  const [greskaSesije, setGreskaSesije] = useState(null);
  const [aktivacijaId, setAktivacijaId] = useState(null);

  useEffect(() => {
    let aktivno = true;

    async function ucitajDetalje() {
      setUcitavanje(true);
      setGreska(null);
      setGreskaSesije(null);

      try {
        const [course, students, sessions] = await Promise.all([
          getCourse(id),
          getCourseStudents(id),
          getCourseSessions(id),
        ]);

        if (aktivno) {
          setPredmet(course);
          setStudenti(students);
          setSesije(sessions);
        }
      } catch (err) {
        if (aktivno) {
          setGreska(err.message || "Greska prilikom dohvata predmeta.");
          setPredmet(null);
        }
      } finally {
        if (aktivno) {
          setUcitavanje(false);
        }
      }
    }

    ucitajDetalje();

    return () => {
      aktivno = false;
    };
  }, [id]);

  const handleAktiviraj = async (sesija) => {
    setAktivacijaId(sesija.id);
    setGreskaSesije(null);

    try {
      const aktivnaSesija = await activateSession(sesija.id);
      setSesije((trenutne) => trenutne.map((s) => (s.id === aktivnaSesija.id ? aktivnaSesija : s)));
      navigate(`/sesija/${aktivnaSesija.id}/aktivna`, { state: { session: aktivnaSesija } });
    } catch (err) {
      setGreskaSesije(err.message || "Greska prilikom aktivacije sesije.");
    } finally {
      setAktivacijaId(null);
    }
  };

  if (ucitavanje) {
    return <LoadingSpinner label="Ucitavanje predmeta..." />;
  }

  if (!predmet) {
    return (
      <div>
        <h1 className="page-title mb-1">Predmet nije pronadjen</h1>
        <p className="text-[var(--color-text-secondary)] mb-6">ID predmeta: {id}</p>
        {greska && (
          <div className="mb-4">
            <ErrorMessage message={greska} />
          </div>
        )}
        <button onClick={() => navigate("/predmeti")} className="btn-secondary">
          Nazad
        </button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="page-title mb-1">{predmet.name}</h1>
      <p className="text-[var(--color-text-secondary)] mb-6">Sifra: {predmet.code}</p>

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

      <section className="mb-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-xl font-bold text-[var(--color-text)]">Sesije</h2>
          <span className="text-sm text-[var(--color-text-secondary)]">{sesije.length} ukupno</span>
        </div>

        {greskaSesije && (
          <div className="mb-4">
            <ErrorMessage message={greskaSesije} />
          </div>
        )}

        {sesije.length === 0 ? (
          <div className="empty-state">Jos nema kreiranih sesija za ovaj predmet.</div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--color-primary)] text-white">
                <tr>
                  <th className="px-4 py-3 font-semibold">Datum</th>
                  <th className="px-4 py-3 font-semibold">Termin</th>
                  <th className="px-4 py-3 font-semibold">Aktivnost</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Akcija</th>
                </tr>
              </thead>
              <tbody>
                {sesije.map((sesija, i) => (
                  <tr
                    key={sesija.id}
                    className={`border-t border-pink-100 transition-colors hover:bg-pink-50 ${
                      i % 2 === 1 ? "bg-pink-50/50" : ""
                    }`}
                  >
                    <td className="px-4 py-3 whitespace-nowrap">{sesija.date}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatTime(sesija.start_time)}-{formatTime(sesija.end_time)}
                    </td>
                    <td className="px-4 py-3">
                      {formatClassType(sesija.activity_type)}
                      {sesija.group_number ? ` / Grupa ${sesija.group_number}` : ""}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${sessionBadgeClass(
                          sesija.status
                        )}`}
                      >
                        {formatSessionStatus(sesija.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {sesija.status === "ACTIVE" ? (
                        <button
                          onClick={() => navigate(`/sesija/${sesija.id}/aktivna`, { state: { session: sesija } })}
                          className="btn-primary px-3 py-1.5 text-xs"
                        >
                          Otvori QR
                        </button>
                      ) : sesija.status === "CREATED" ? (
                        <button
                          onClick={() => handleAktiviraj(sesija)}
                          disabled={aktivacijaId === sesija.id}
                          className="btn-primary px-3 py-1.5 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {aktivacijaId === sesija.id ? "Aktivacija..." : "Aktiviraj"}
                        </button>
                      ) : (
                        <button
                          onClick={() => navigate(`/sesija/${sesija.id}/prijave`)}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          Prijave
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-xl font-bold text-[var(--color-text)]">Studenti</h2>
          <span className="text-sm text-[var(--color-text-secondary)]">{studenti.length} ukupno</span>
        </div>

        {studenti.length === 0 ? (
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
                    className={`border-t border-pink-100 transition-colors hover:bg-pink-50 ${
                      i % 2 === 1 ? "bg-pink-50/50" : ""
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
      </section>
    </div>
  );
}

export default DetaljiPredmeta;

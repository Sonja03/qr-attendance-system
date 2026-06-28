import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import { createSession, activateSession, getCourse, CLASS_TYPE_LABELS, formatSessionStatus } from "../api/api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorMessage from "../components/ErrorMessage";
import SuccessMessage from "../components/SuccessMessage";

function KreiranjeSesije() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [predmet, setPredmet] = useState(null);
  const [ucitavanjePredmeta, setUcitavanjePredmeta] = useState(true);
  const [greskaPredmeta, setGreskaPredmeta] = useState(null);

  const [forma, setForma] = useState({
    activityType: "LECTURE",
    date: "",
    startTime: "",
    endTime: "",
    groupNumber: "",
    createdByEmail: "",
  });

  const [creating, setCreating] = useState(false);
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState(null);
  const [session, setSession] = useState(null);

  useEffect(() => {
    let aktivno = true;

    async function ucitajPredmet() {
      setUcitavanjePredmeta(true);
      setGreskaPredmeta(null);

      try {
        const podaci = await getCourse(id);
        if (aktivno) {
          setPredmet(podaci);
        }
      } catch (err) {
        if (aktivno) {
          setGreskaPredmeta(err.message || "Greska prilikom dohvata predmeta.");
          setPredmet(null);
        }
      } finally {
        if (aktivno) {
          setUcitavanjePredmeta(false);
        }
      }
    }

    ucitajPredmet();

    return () => {
      aktivno = false;
    };
  }, [id]);

  const handleChange = (polje) => (e) => {
    setForma({ ...forma, [polje]: e.target.value });
  };

  const handleKreiraj = async () => {
    if (!forma.date || !forma.startTime || !forma.endTime || !forma.createdByEmail) {
      setError("Popunite sva obavezna polja.");
      return;
    }

    setError(null);
    setCreating(true);

    try {
      const novaSesija = await createSession(
        Number(id),
        forma.activityType,
        forma.date,
        forma.startTime,
        forma.endTime,
        forma.groupNumber ? Number(forma.groupNumber) : null,
        forma.createdByEmail
      );
      setSession(novaSesija);
    } catch (err) {
      setError(err.message || "Greska prilikom kreiranja sesije.");
    } finally {
      setCreating(false);
    }
  };

  const handleAktiviraj = async () => {
    setError(null);
    setActivating(true);

    try {
      const aktivnaSesija = await activateSession(session.id);
      navigate(`/sesija/${aktivnaSesija.id}/aktivna`, { state: { session: aktivnaSesija } });
    } catch (err) {
      setError(err.message || "Greska prilikom aktivacije sesije.");
      setActivating(false);
    }
  };

  if (ucitavanjePredmeta) {
    return <LoadingSpinner label="Ucitavanje predmeta..." />;
  }

  if (!predmet) {
    return (
      <div>
        <h1 className="page-title mb-1">Predmet nije pronadjen</h1>
        <p className="text-[var(--color-text-secondary)] mb-6">ID predmeta: {id}</p>
        {greskaPredmeta && (
          <div className="mb-4">
            <ErrorMessage message={greskaPredmeta} />
          </div>
        )}
        <button onClick={() => navigate("/predmeti")} className="btn-secondary">
          Nazad
        </button>
      </div>
    );
  }

  if (session) {
    return (
      <div>
        <h1 className="page-title mb-6">Kreiranje nove sesije</h1>

        <div className="max-w-md">
          <SuccessMessage message="Sesija je kreirana.">
            <p className="text-sm text-[var(--color-text)] mb-1">
              {CLASS_TYPE_LABELS[session.activity_type] || session.activity_type}
              {session.group_number ? ` / Grupa ${session.group_number}` : ""}
            </p>
            <p className="text-sm text-[var(--color-text)] mb-1">
              {session.date} / {session.start_time?.slice(0, 5)}-{session.end_time?.slice(0, 5)}
            </p>
            <p className="text-sm text-[var(--color-text)]">Status: {formatSessionStatus(session.status)}</p>
          </SuccessMessage>

          {activating && <LoadingSpinner label="Aktivacija u toku..." />}
          {error && !activating && (
            <div className="mt-4">
              <ErrorMessage message={error} />
            </div>
          )}

          <button
            onClick={handleAktiviraj}
            disabled={activating}
            className="btn-primary w-full mt-4 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
          >
            Aktiviraj sesiju
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="page-title mb-1">Kreiranje nove sesije</h1>
      <p className="text-[var(--color-text-secondary)] mb-6">Predmet: {predmet.name}</p>

      <div className="card p-6 max-w-md space-y-4">
        <div>
          <label className="field-label">Tip aktivnosti</label>
          <select value={forma.activityType} onChange={handleChange("activityType")} className="input-field">
            {Object.entries(CLASS_TYPE_LABELS).map(([vrijednost, naziv]) => (
              <option key={vrijednost} value={vrijednost}>
                {naziv}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="field-label">Datum</label>
          <input type="date" value={forma.date} onChange={handleChange("date")} className="input-field" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="field-label">Pocetak</label>
            <input
              type="time"
              value={forma.startTime}
              onChange={handleChange("startTime")}
              className="input-field"
            />
          </div>
          <div>
            <label className="field-label">Kraj</label>
            <input type="time" value={forma.endTime} onChange={handleChange("endTime")} className="input-field" />
          </div>
        </div>

        <div>
          <label className="field-label">Broj grupe</label>
          <input
            type="number"
            min="1"
            value={forma.groupNumber}
            onChange={handleChange("groupNumber")}
            className="input-field"
            placeholder="Opciono"
          />
        </div>

        <div>
          <label className="field-label">Email predavaca</label>
          <input
            type="email"
            value={forma.createdByEmail}
            onChange={handleChange("createdByEmail")}
            className="input-field"
            placeholder="ime.prezime@etf.unibl.org"
          />
        </div>

        {creating && <LoadingSpinner label="Kreiranje sesije..." />}
        {error && !creating && <ErrorMessage message={error} />}

        <button
          onClick={handleKreiraj}
          disabled={creating}
          className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
        >
          Kreiraj sesiju
        </button>
      </div>
    </div>
  );
}

export default KreiranjeSesije;

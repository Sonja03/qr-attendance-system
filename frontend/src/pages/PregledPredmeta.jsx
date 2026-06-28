import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";

import { getAllCourses, formatClassType } from "../api/api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorMessage from "../components/ErrorMessage";

function PregledPredmeta() {
  const navigate = useNavigate();
  const [predmeti, setPredmeti] = useState([]);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState(null);

  useEffect(() => {
    let aktivno = true;

    async function ucitajPredmete() {
      setUcitavanje(true);
      setGreska(null);

      try {
        const podaci = await getAllCourses();
        if (aktivno) {
          setPredmeti(podaci);
        }
      } catch (err) {
        if (aktivno) {
          setGreska(err.message || "Greska prilikom dohvata predmeta.");
        }
      } finally {
        if (aktivno) {
          setUcitavanje(false);
        }
      }
    }

    ucitajPredmete();

    return () => {
      aktivno = false;
    };
  }, []);

  if (ucitavanje) {
    return <LoadingSpinner label="Ucitavanje predmeta..." />;
  }

  return (
    <div>
      <h1 className="page-title mb-6">Moji predmeti</h1>

      {greska && (
        <div className="mb-4">
          <ErrorMessage message={greska} />
        </div>
      )}

      {predmeti.length === 0 ? (
        <div className="empty-state">
          <p className="mb-3">Uploadujte evidencionu listu da kreirate prvi predmet.</p>
          <Link to="/predmeti/novi/upload" className="btn-primary">
            Upload liste
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {predmeti.map((predmet) => (
            <div key={predmet.id} className="card-hover overflow-hidden flex flex-col">
              <div className="h-1.5 bg-[var(--color-accent)]" />
              <div className="p-5 flex flex-col flex-1">
                <span className="badge self-start mb-3">{predmet.study_program}</span>
                <h2 className="text-lg font-bold text-[var(--color-text)] mb-2">{predmet.name}</h2>
                <p className="text-sm text-[var(--color-text-secondary)]">Sifra: {predmet.code}</p>
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Godina {predmet.study_year} / Semestar {predmet.semester}
                </p>
                <p className="text-sm text-[var(--color-text-secondary)] mb-5">
                  {formatClassType(predmet.class_type)}
                  {predmet.group_name ? ` / Grupa ${predmet.group_name}` : ""}
                </p>
                <button
                  onClick={() => navigate(`/predmeti/${predmet.id}`)}
                  className="btn-primary mt-auto w-full"
                >
                  Otvori
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default PregledPredmeta;

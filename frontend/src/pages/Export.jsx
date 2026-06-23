import { useCallback, useEffect, useState } from "react";

import {
  getAllCourses,
  getCourseSessions,
  getCourseStudents,
  getSessionAttendance,
  formatClassType,
  formatSessionStatus,
} from "../api/api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorMessage from "../components/ErrorMessage";
import {
  formatDatum,
  exportSessionToExcel,
  exportSessionToPdf,
  exportCumulativeToExcel,
  exportCumulativeToPdf,
} from "../utils/exportUtils";

// Kumulativna statistika se racuna na frontendu iz postojecih API podataka
// (studenti + prisustva po sesiji), isto kao u Analitika.jsx.
function izracunajKumulativnuStatistiku(studenti, sesije, dashboardi) {
  const dolasciPoStudentu = new Map();

  sesije.forEach((sesija) => {
    const prisutni = dashboardi.get(sesija.id)?.attendances || [];
    prisutni.forEach((a) => {
      dolasciPoStudentu.set(a.student_id, (dolasciPoStudentu.get(a.student_id) || 0) + 1);
    });
  });

  const ukupnoSesija = sesije.length;

  return studenti
    .map((s) => {
      const dolasci = dolasciPoStudentu.get(s.id) || 0;
      return {
        ...s,
        dolasci,
        izostanci: ukupnoSesija - dolasci,
        procenat: ukupnoSesija > 0 ? (dolasci / ukupnoSesija) * 100 : 0,
      };
    })
    .sort((a, b) => b.dolasci - a.dolasci);
}

function Export() {
  const [predmeti, setPredmeti] = useState([]);
  const [ucitavanjePredmeta, setUcitavanjePredmeta] = useState(true);
  const [greskaPredmeta, setGreskaPredmeta] = useState(null);

  const [izabranId, setIzabranId] = useState(null);
  const [sesije, setSesije] = useState([]);
  const [ucitavanjeSesija, setUcitavanjeSesija] = useState(false);
  const [greskaSesija, setGreskaSesija] = useState(null);

  const [exportKey, setExportKey] = useState(null);
  const [greskaExport, setGreskaExport] = useState(null);

  useEffect(() => {
    let aktivno = true;

    getAllCourses()
      .then((podaci) => {
        if (!aktivno) return;
        setPredmeti(podaci);
        setGreskaPredmeta(null);
      })
      .catch((err) => {
        if (aktivno) setGreskaPredmeta(err.message || "Greška prilikom dohvata predmeta.");
      })
      .finally(() => {
        if (aktivno) setUcitavanjePredmeta(false);
      });

    return () => {
      aktivno = false;
    };
  }, []);

  const ucitajSesije = useCallback(async (courseId) => {
    setUcitavanjeSesija(true);
    setGreskaSesija(null);
    setSesije([]);

    try {
      const podaci = await getCourseSessions(courseId);
      const odrzane = podaci
        .filter((s) => s.status !== "CREATED")
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
      setSesije(odrzane);
    } catch (err) {
      setGreskaSesija(err.message || "Greška prilikom dohvata sesija.");
    } finally {
      setUcitavanjeSesija(false);
    }
  }, []);

  const handleIzaberiPredmet = (id) => {
    setIzabranId(id);
    setGreskaExport(null);
    ucitajSesije(id);
  };

  const izabraniPredmet = predmeti.find((p) => String(p.id) === String(izabranId));

  const handleExportSesije = async (sesija, format) => {
    const key = `sesija-${sesija.id}-${format}`;
    setExportKey(key);
    setGreskaExport(null);

    try {
      const dashboard = await getSessionAttendance(sesija.id);
      if (format === "excel") {
        exportSessionToExcel(izabraniPredmet, sesija, dashboard.attendances);
      } else {
        exportSessionToPdf(izabraniPredmet, sesija, dashboard.attendances);
      }
    } catch (err) {
      setGreskaExport(err.message || "Greška prilikom generisanja exporta.");
    } finally {
      setExportKey(null);
    }
  };

  const handleExportKumulativno = async (format) => {
    const key = `kumulativno-${format}`;
    setExportKey(key);
    setGreskaExport(null);

    try {
      const studenti = await getCourseStudents(izabranId);
      const parovi = await Promise.all(
        sesije.map(async (sesija) => [sesija.id, await getSessionAttendance(sesija.id)])
      );
      const statistika = izracunajKumulativnuStatistiku(studenti, sesije, new Map(parovi));

      if (format === "excel") {
        exportCumulativeToExcel(izabraniPredmet, statistika);
      } else {
        exportCumulativeToPdf(izabraniPredmet, statistika);
      }
    } catch (err) {
      setGreskaExport(err.message || "Greška prilikom generisanja exporta.");
    } finally {
      setExportKey(null);
    }
  };

  return (
    <div>
      <h1 className="page-title mb-1">Export podataka</h1>
      <p className="text-[var(--color-text-secondary)] mb-6">Odaberite predmet za izvoz podataka o prisustvu.</p>

      {ucitavanjePredmeta ? (
        <LoadingSpinner label="Učitavanje predmeta..." />
      ) : greskaPredmeta ? (
        <ErrorMessage message={greskaPredmeta} />
      ) : predmeti.length === 0 ? (
        <div className="empty-state">Nema dostupnih predmeta.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
          {predmeti.map((predmet) => {
            const aktivan = String(predmet.id) === String(izabranId);
            return (
              <button
                key={predmet.id}
                type="button"
                onClick={() => handleIzaberiPredmet(predmet.id)}
                className={`card-hover overflow-hidden flex flex-col text-left cursor-pointer ${
                  aktivan ? "ring-2 ring-[var(--color-accent)]" : ""
                }`}
              >
                <div className={`h-1.5 ${aktivan ? "bg-[var(--color-accent)]" : "bg-slate-200"}`} />
                <div className="p-5">
                  <span className="badge mb-3">{predmet.study_program}</span>
                  <h2 className="text-lg font-bold text-[var(--color-text)] mb-1">{predmet.name}</h2>
                  <p className="text-sm text-[var(--color-text-secondary)]">Šifra: {predmet.code}</p>
                  <p className="text-sm text-[var(--color-text-secondary)]">
                    {formatClassType(predmet.class_type)}
                    {predmet.group_name ? ` · Grupa ${predmet.group_name}` : ""}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {izabranId && izabraniPredmet && (
        <div>
          <h2 className="text-xl font-bold text-[var(--color-text)] mb-4">{izabraniPredmet.name}</h2>

          {greskaExport && (
            <div className="mb-4">
              <ErrorMessage message={greskaExport} />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card p-5">
              <h3 className="font-bold text-[var(--color-text)] mb-1">Export pojedinačne sesije</h3>
              <p className="text-sm text-[var(--color-text-secondary)] mb-4">
                Izaberite sesiju i format izvoza liste prisutnih studenata.
              </p>

              {ucitavanjeSesija ? (
                <LoadingSpinner label="Učitavanje sesija..." />
              ) : greskaSesija ? (
                <ErrorMessage message={greskaSesija} />
              ) : sesije.length === 0 ? (
                <div className="empty-state">Predmet nema održanih sesija.</div>
              ) : (
                <ul className="divide-y divide-slate-100 -mx-5 -mb-1 max-h-80 overflow-y-auto">
                  {sesije.map((sesija) => {
                    const excelKey = `sesija-${sesija.id}-excel`;
                    const pdfKey = `sesija-${sesija.id}-pdf`;
                    return (
                      <li key={sesija.id} className="px-5 py-3 flex items-center justify-between gap-3 flex-wrap">
                        <div>
                          <p className="text-sm font-semibold text-[var(--color-text)]">{formatDatum(sesija.date)}</p>
                          <p className="text-xs text-[var(--color-text-secondary)]">
                            {formatClassType(sesija.activity_type)}
                            {sesija.group_number ? ` · Grupa ${sesija.group_number}` : ""}
                            {" · "}
                            {formatSessionStatus(sesija.status)}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleExportSesije(sesija, "excel")}
                            disabled={exportKey === excelKey}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {exportKey === excelKey ? "..." : "Excel"}
                          </button>
                          <button
                            onClick={() => handleExportSesije(sesija, "pdf")}
                            disabled={exportKey === pdfKey}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {exportKey === pdfKey ? "..." : "PDF"}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="card p-5">
              <h3 className="font-bold text-[var(--color-text)] mb-1">Kumulativni export</h3>
              <p className="text-sm text-[var(--color-text-secondary)] mb-4">
                Svi studenti predmeta sortirani po broju dolazaka, sa brojem izostanaka i procentom prisustva.
              </p>

              {ucitavanjeSesija ? (
                <LoadingSpinner label="Učitavanje sesija..." />
              ) : sesije.length === 0 ? (
                <div className="empty-state">Predmet nema održanih sesija.</div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => handleExportKumulativno("excel")}
                    disabled={exportKey === "kumulativno-excel"}
                    className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                  >
                    {exportKey === "kumulativno-excel" ? "Generisanje..." : "Export Excel"}
                  </button>
                  <button
                    onClick={() => handleExportKumulativno("pdf")}
                    disabled={exportKey === "kumulativno-pdf"}
                    className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                  >
                    {exportKey === "kumulativno-pdf" ? "Generisanje..." : "Export PDF"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Export;

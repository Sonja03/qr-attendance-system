import { useCallback, useEffect, useState } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

import {
  getAllCourses,
  getCourseStudents,
  getCourseSessions,
  getSessionAttendance,
  formatClassType,
  formatSessionStatus,
  ATTENDANCE_THRESHOLD,
} from "../api/api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorMessage from "../components/ErrorMessage";

const BOJA_ACCENT = "#3b82f6";

function formatDatumKratko(datum) {
  const [, mjesec, dan] = datum.split("-");
  return `${dan}.${mjesec}.`;
}

// Sve analiticke vrijednosti se racunaju na frontendu iz postojecih API podataka
// (studenti, sesije, prisustva po sesiji) - backend nema poseban analytics endpoint.
function izracunajAnalitiku(studenti, sesije, dashboardi) {
  const odrzaneSesije = sesije.filter((s) => s.status !== "CREATED");
  const dolasciPoStudentu = new Map();

  const trend = odrzaneSesije
    .map((sesija) => {
      const prisutni = dashboardi.get(sesija.id)?.attendances || [];
      prisutni.forEach((a) => {
        dolasciPoStudentu.set(a.student_id, (dolasciPoStudentu.get(a.student_id) || 0) + 1);
      });

      return {
        datum: sesija.date,
        datumKratko: formatDatumKratko(sesija.date),
        naziv: `${sesija.date} · ${formatClassType(sesija.activity_type)}`,
        procenat: studenti.length > 0 ? Math.round((prisutni.length / studenti.length) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0));

  const ukupnoSesija = odrzaneSesije.length;

  const tabelaStudenata = studenti.map((s) => {
    const dolasci = dolasciPoStudentu.get(s.id) || 0;
    const procenat = ukupnoSesija > 0 ? (dolasci / ukupnoSesija) * 100 : 0;
    return {
      ...s,
      dolasci,
      izostanci: ukupnoSesija - dolasci,
      procenat,
      ispodPraga: procenat < ATTENDANCE_THRESHOLD * 100,
    };
  });

  const prosjecnoPrisustvo =
    tabelaStudenata.length > 0
      ? tabelaStudenata.reduce((zbir, s) => zbir + s.procenat, 0) / tabelaStudenata.length
      : 0;

  const sesijePregled = [...odrzaneSesije]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .map((sesija) => {
      const prisutni = dashboardi.get(sesija.id)?.total_attendance ?? 0;
      return {
        ...sesija,
        prisutni,
        procenat: studenti.length > 0 ? (prisutni / studenti.length) * 100 : 0,
      };
    });

  return {
    ukupnoStudenata: studenti.length,
    brojSesija: ukupnoSesija,
    prosjecnoPrisustvo,
    tabelaStudenata,
    trend,
    sesijePregled,
  };
}

function Analitika() {
  const [predmeti, setPredmeti] = useState([]);
  const [ucitavanjePredmeta, setUcitavanjePredmeta] = useState(true);
  const [greskaPredmeta, setGreskaPredmeta] = useState(null);

  const [izabranId, setIzabranId] = useState(null);
  const [analitika, setAnalitika] = useState(null);
  const [ucitavanjeAnalitike, setUcitavanjeAnalitike] = useState(false);
  const [greskaAnalitike, setGreskaAnalitike] = useState(null);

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

  const ucitajAnalitiku = useCallback(async (courseId) => {
    setUcitavanjeAnalitike(true);
    setGreskaAnalitike(null);
    setAnalitika(null);

    try {
      const [studenti, sesije] = await Promise.all([getCourseStudents(courseId), getCourseSessions(courseId)]);

      const odrzaneSesije = sesije.filter((s) => s.status !== "CREATED");
      const parovi = await Promise.all(
        odrzaneSesije.map(async (sesija) => [sesija.id, await getSessionAttendance(sesija.id)])
      );

      setAnalitika(izracunajAnalitiku(studenti, sesije, new Map(parovi)));
    } catch (err) {
      setGreskaAnalitike(err.message || "Greška prilikom obrade analitike.");
    } finally {
      setUcitavanjeAnalitike(false);
    }
  }, []);

  const handleIzaberiPredmet = (id) => {
    setIzabranId(id);
    ucitajAnalitiku(id);
  };

  const izabraniPredmet = predmeti.find((p) => String(p.id) === String(izabranId));

  return (
    <div>
      <h1 className="page-title mb-1">Analitika prisustva</h1>
      <p className="text-[var(--color-text-secondary)] mb-6">Odaberite predmet za detaljan pregled prisustva.</p>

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

      {izabranId &&
        (ucitavanjeAnalitike ? (
          <LoadingSpinner label="Učitavanje analitike..." />
        ) : greskaAnalitike ? (
          <ErrorMessage message={greskaAnalitike} />
        ) : analitika ? (
          <div>
            <h2 className="text-xl font-bold text-[var(--color-text)] mb-4">{izabraniPredmet?.name}</h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="card-hover p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0 bg-blue-50 text-blue-600">
                  👥
                </div>
                <div>
                  <p className="text-sm text-[var(--color-text-secondary)]">Ukupno studenata</p>
                  <p className="text-2xl font-bold text-[var(--color-primary)]">{analitika.ukupnoStudenata}</p>
                </div>
              </div>
              <div className="card-hover p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0 bg-emerald-50 text-emerald-600">
                  📈
                </div>
                <div>
                  <p className="text-sm text-[var(--color-text-secondary)]">Prosječno prisustvo</p>
                  <p className="text-2xl font-bold text-[var(--color-primary)]">
                    {analitika.prosjecnoPrisustvo.toFixed(1)}%
                  </p>
                </div>
              </div>
              <div className="card-hover p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0 bg-amber-50 text-amber-600">
                  🗓️
                </div>
                <div>
                  <p className="text-sm text-[var(--color-text-secondary)]">Broj sesija</p>
                  <p className="text-2xl font-bold text-[var(--color-primary)]">{analitika.brojSesija}</p>
                </div>
              </div>
            </div>

            <div className="card p-5 mb-6">
              <p className="text-sm font-semibold text-[var(--color-text)] mb-3">Trend prisustva tokom semestra</p>
              {analitika.trend.length === 0 ? (
                <div className="empty-state">Nema održanih sesija za prikaz trenda.</div>
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={analitika.trend} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="datumKratko" tick={{ fontSize: 12, fill: "#64748b" }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "#64748b" }} unit="%" />
                    <Tooltip
                      formatter={(vrijednost) => [`${vrijednost}%`, "Prisustvo"]}
                      labelFormatter={(label, payload) => payload?.[0]?.payload?.naziv || label}
                    />
                    <Line type="monotone" dataKey="procenat" stroke={BOJA_ACCENT} strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="mb-6">
              <p className="text-sm font-semibold text-[var(--color-text)] mb-3">
                Prisustvo po studentima{" "}
                <span className="text-[var(--color-text-secondary)] font-normal">
                  (prag prisustva: {(ATTENDANCE_THRESHOLD * 100).toFixed(0)}%)
                </span>
              </p>

              {analitika.tabelaStudenata.length === 0 ? (
                <div className="empty-state">Nema studenata za prikaz.</div>
              ) : (
                <div className="card overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[var(--color-primary)] text-white">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Ime i prezime</th>
                        <th className="px-4 py-3 font-semibold">Broj indeksa</th>
                        <th className="px-4 py-3 font-semibold">Dolasci</th>
                        <th className="px-4 py-3 font-semibold">Izostanci</th>
                        <th className="px-4 py-3 font-semibold">Prisustvo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analitika.tabelaStudenata.map((s, i) => (
                        <tr
                          key={s.id}
                          className={`border-t border-slate-100 transition-colors hover:bg-blue-50 ${
                            s.ispodPraga ? "bg-red-50" : i % 2 === 1 ? "bg-slate-50/70" : ""
                          }`}
                        >
                          <td className="px-4 py-3 whitespace-nowrap">
                            {s.first_name} {s.last_name}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">{s.index_number}</td>
                          <td className="px-4 py-3">{s.dolasci}</td>
                          <td className="px-4 py-3">{s.izostanci}</td>
                          <td
                            className={`px-4 py-3 font-semibold ${
                              s.ispodPraga ? "text-red-600" : "text-[var(--color-text)]"
                            }`}
                          >
                            {s.procenat.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <p className="text-sm font-semibold text-[var(--color-text)] mb-3">Pregled prisustva po sesijama</p>
              {analitika.sesijePregled.length === 0 ? (
                <div className="empty-state">Nema održanih sesija za prikaz.</div>
              ) : (
                <div className="card overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[var(--color-primary)] text-white">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Datum</th>
                        <th className="px-4 py-3 font-semibold">Tip</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Prisutno</th>
                        <th className="px-4 py-3 font-semibold">Procenat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analitika.sesijePregled.map((sesija, i) => (
                        <tr
                          key={sesija.id}
                          className={`border-t border-slate-100 transition-colors hover:bg-blue-50 ${
                            i % 2 === 1 ? "bg-slate-50/70" : ""
                          }`}
                        >
                          <td className="px-4 py-3 whitespace-nowrap">
                            {sesija.date} · {sesija.start_time?.slice(0, 5)}–{sesija.end_time?.slice(0, 5)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {formatClassType(sesija.activity_type)}
                            {sesija.group_number ? ` · Grupa ${sesija.group_number}` : ""}
                          </td>
                          <td className="px-4 py-3">
                            <span className="badge">{formatSessionStatus(sesija.status)}</span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {sesija.prisutni}/{analitika.ukupnoStudenata}
                          </td>
                          <td className="px-4 py-3">{sesija.procenat.toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : null)}
    </div>
  );
}

export default Analitika;

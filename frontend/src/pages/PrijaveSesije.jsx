import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import { getSessionAttendance, deleteAttendance, formatSessionStatus } from "../api/api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorMessage from "../components/ErrorMessage";

const REFRESH_MS = 5000;

function PrijaveSesije() {
  const { id } = useParams();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const ucitajPodatke = useCallback(async () => {
    try {
      const podaci = await getSessionAttendance(id);
      setDashboard(podaci);
      setError(null);
    } catch (err) {
      setError(err.message || "Greška prilikom dohvata prijava.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    ucitajPodatke();
    const intervalId = setInterval(ucitajPodatke, REFRESH_MS);
    return () => clearInterval(intervalId);
  }, [ucitajPodatke]);

  const handleObrisi = async (attendanceId) => {
    setDeletingId(attendanceId);
    try {
      await deleteAttendance(attendanceId);
      await ucitajPodatke();
    } catch (err) {
      setError(err.message || "Greška prilikom brisanja prijave.");
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Učitavanje prijava..." />;
  }

  if (!dashboard) {
    return <ErrorMessage message={error || "Sesija nije pronađena."} />;
  }

  const aktivna = dashboard.session_status === "ACTIVE";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="page-title">{dashboard.course_name}</h1>
          <p className="text-[var(--color-text-secondary)]">Šifra: {dashboard.course_code}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span
              className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                aktivna ? "bg-green-400 animate-ping" : "bg-slate-300"
              }`}
            />
            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${aktivna ? "bg-green-500" : "bg-slate-400"}`} />
          </span>
          <span className="badge">{formatSessionStatus(dashboard.session_status)}</span>
        </div>
      </div>

      {error && (
        <div className="mb-4">
          <ErrorMessage message={error} />
        </div>
      )}

      <div className="card p-5 mb-6 max-w-xs">
        <p className="text-sm text-[var(--color-text-secondary)]">Trenutno prijavljeno</p>
        <p className="text-3xl font-bold text-[var(--color-text)]">{dashboard.total_attendance}</p>
      </div>

      {dashboard.attendances.length === 0 ? (
        <div className="empty-state">Još nema prijavljenih studenata.</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--color-primary)] text-white">
              <tr>
                <th className="px-4 py-3 font-semibold">Ime i prezime</th>
                <th className="px-4 py-3 font-semibold">Broj indeksa</th>
                <th className="px-4 py-3 font-semibold">E-mail</th>
                <th className="px-4 py-3 font-semibold">Vrijeme prijave</th>
                <th className="px-4 py-3 font-semibold">IP adresa</th>
                <th className="px-4 py-3 font-semibold">User-agent</th>
                <th className="px-4 py-3 font-semibold"></th>
              </tr>
            </thead>
            <tbody>
              {dashboard.attendances.map((a, i) => (
                <tr
                  key={a.attendance_id}
                  className={`border-t border-slate-100 transition-colors hover:bg-blue-50 ${
                    i % 2 === 1 ? "bg-slate-50/70" : ""
                  }`}
                >
                  <td className="px-4 py-3 whitespace-nowrap">
                    {a.first_name} {a.last_name}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{a.index_number}</td>
                  <td className="px-4 py-3">{a.email}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{new Date(a.check_in_time).toLocaleTimeString()}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{a.ip_address || "—"}</td>
                  <td className="px-4 py-3 max-w-xs truncate" title={a.user_agent || ""}>
                    {a.user_agent || "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleObrisi(a.attendance_id)}
                      disabled={deletingId === a.attendance_id}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {deletingId === a.attendance_id ? "Brisanje..." : "Obriši"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default PrijaveSesije;

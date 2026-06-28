import { useEffect, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";

import { getQrToken, closeSession, getSession, getCourse, formatClassType, formatSessionStatus } from "../api/api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorMessage from "../components/ErrorMessage";

const DEFAULT_QR_SECONDS = 120;

function AktivnaSesija() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [session, setSession] = useState(location.state?.session || null);
  const [predmet, setPredmet] = useState(null);
  const [sessionError, setSessionError] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(!location.state?.session);
  const [qrData, setQrData] = useState(null);
  const [qrError, setQrError] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_QR_SECONDS);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState(null);

  useEffect(() => {
    let aktivno = true;

    async function ucitajSesiju() {
      setSessionLoading(true);
      setSessionError(null);

      try {
        const podaciSesije = await getSession(id);
        if (!aktivno) return;
        setSession(podaciSesije);

        try {
          const podaciPredmeta = await getCourse(podaciSesije.course_id);
          if (aktivno) {
            setPredmet(podaciPredmeta);
          }
        } catch {
          if (aktivno) {
            setPredmet(null);
          }
        }
      } catch (err) {
        if (aktivno) {
          setSessionError(err.message || "Greska prilikom dohvata sesije.");
        }
      } finally {
        if (aktivno) {
          setSessionLoading(false);
        }
      }
    }

    ucitajSesiju();

    return () => {
      aktivno = false;
    };
  }, [id]);

  useEffect(() => {
    let aktivno = true;
    let refreshTimeoutId = null;

    const scheduleRefresh = (expiresIn) => {
      const refreshAfterSeconds = Math.max(Number(expiresIn) || DEFAULT_QR_SECONDS, 1);
      refreshTimeoutId = window.setTimeout(ucitajQr, refreshAfterSeconds * 1000);
    };

    async function ucitajQr() {
      try {
        const podaci = await getQrToken(id);
        if (!aktivno) return;

        const expiresIn = Number(podaci.expires_in) || DEFAULT_QR_SECONDS;
        setQrData(podaci);
        setQrError(null);
        setSecondsLeft(expiresIn);
        scheduleRefresh(expiresIn);
      } catch (err) {
        if (!aktivno) return;
        setQrError(err.message || "Greska prilikom dohvata QR koda.");
      }
    }

    ucitajQr();

    return () => {
      aktivno = false;
      if (refreshTimeoutId) {
        clearTimeout(refreshTimeoutId);
      }
    };
  }, [id]);

  useEffect(() => {
    const tickId = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);

    return () => clearInterval(tickId);
  }, []);

  const handleZatvori = async () => {
    setClosing(true);
    setCloseError(null);

    try {
      await closeSession(id);
      navigate(session ? `/predmeti/${session.course_id}` : "/predmeti");
    } catch (err) {
      setCloseError(err.message || "Greska prilikom zatvaranja sesije.");
      setClosing(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="page-title">Aktivna sesija</h1>
          {sessionLoading ? (
            <p className="text-[var(--color-text-secondary)]">Ucitavanje podataka o sesiji...</p>
          ) : predmet ? (
            <p className="text-[var(--color-text-secondary)]">{predmet.name}</p>
          ) : (
            <p className="text-[var(--color-text-secondary)]">ID sesije: {id}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(`/sesija/${id}/prijave`)} className="btn-secondary">
            Pregled prijava
          </button>
          <button
            onClick={handleZatvori}
            disabled={closing}
            className="btn-danger disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {closing ? "Zatvaranje..." : "Zatvori sesiju"}
          </button>
        </div>
      </div>

      {(sessionError || closeError) && (
        <div className="mb-4 space-y-3">
          {sessionError && <ErrorMessage message={sessionError} />}
          {closeError && <ErrorMessage message={closeError} />}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card aspect-square max-w-sm flex flex-col items-center justify-center gap-4 p-6">
          {qrError ? (
            <ErrorMessage message={qrError} />
          ) : !qrData ? (
            <LoadingSpinner label="Generisanje QR koda..." />
          ) : (
            <>
              <div className="bg-white p-4 rounded-lg">
                <QRCodeSVG value={qrData.scan_url} size={200} />
              </div>
              <p className="text-sm text-[var(--color-text-secondary)]">
                Sljedece osvjezavanje za {secondsLeft}s
              </p>
            </>
          )}
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-pink-400 opacity-75 animate-ping" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-pink-500" />
            </span>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Status:{" "}
              <span className="font-bold text-[var(--color-text)]">
                {session ? formatSessionStatus(session.status) : "Aktivna"}
              </span>
            </p>
          </div>

          {session ? (
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--color-text-secondary)]">Tip aktivnosti</dt>
                <dd className="font-medium text-[var(--color-text)] text-right">{formatClassType(session.activity_type)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--color-text-secondary)]">Datum</dt>
                <dd className="font-medium text-[var(--color-text)]">{session.date}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--color-text-secondary)]">Termin</dt>
                <dd className="font-medium text-[var(--color-text)]">
                  {session.start_time?.slice(0, 5)}-{session.end_time?.slice(0, 5)}
                </dd>
              </div>
              {session.group_number && (
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--color-text-secondary)]">Grupa</dt>
                  <dd className="font-medium text-[var(--color-text)]">{session.group_number}</dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="text-sm text-[var(--color-text-secondary)]">ID sesije: {id}</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default AktivnaSesija;

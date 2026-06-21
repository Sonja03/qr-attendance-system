import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { checkIn } from "../api/api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorMessage from "../components/ErrorMessage";
import SuccessMessage from "../components/SuccessMessage";

const ERROR_MESSAGES_BY_STATUS = {
  400: "QR kod je istekao. Skenirajte novi kod.",
  404: "Niste student ovog predmeta.",
  409: "Već ste evidentirani na ovoj sesiji.",
};

const DEFAULT_ERROR_MESSAGE = "Greška pri evidenciji prisustva. Pokušajte ponovo.";

// stranica za skeniranje, bez sidebar navigacije jer se otvara na mobitelu
function ScanStranica() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const handlePrijavi = async () => {
    if (!email) {
      setError("Unesite email adresu.");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const odgovor = await checkIn(token, email);
      setResult(odgovor);
    } catch (err) {
      setError(ERROR_MESSAGES_BY_STATUS[err.status] || DEFAULT_ERROR_MESSAGE);
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-accent)] px-4">
        <div className="card w-full max-w-sm p-8">
          <ErrorMessage message="Nevažeći link. Skenirajte QR kod ponovo." />
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-accent)] px-4">
        <div className="card w-full max-w-sm p-8">
          <SuccessMessage message="Prisustvo evidentirano uspješno!">
            {result.student && <p className="text-sm text-[var(--color-text)] mb-1">{result.student}</p>}
            {result.session && <p className="text-sm text-[var(--color-text)]">{result.session}</p>}
          </SuccessMessage>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-accent)] px-4">
      <div className="card w-full max-w-sm p-8 text-center">
        <h1 className="page-title mb-1">Evidencija prisustva</h1>
        <p className="text-[var(--color-text-secondary)] mb-6">Unesite email da potvrdite prisustvo</p>

        <div className="text-left">
          <label className="field-label">Email studenta</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-field"
            placeholder="ime.prezime@etf.unibl.org"
            inputMode="email"
            autoCapitalize="none"
            autoComplete="email"
          />
        </div>

        {submitting && (
          <div className="mt-4">
            <LoadingSpinner label="Evidentiranje prisustva..." />
          </div>
        )}
        {error && !submitting && (
          <div className="mt-4">
            <ErrorMessage message={error} />
          </div>
        )}

        <button
          onClick={handlePrijavi}
          disabled={submitting}
          className="btn-primary w-full mt-6 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
        >
          {submitting ? "Prijavljivanje..." : "Prijavi prisustvo"}
        </button>
      </div>
    </div>
  );
}

export default ScanStranica;

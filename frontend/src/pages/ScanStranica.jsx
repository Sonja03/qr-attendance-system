import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import keycloak from "../keycloak";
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

// stranica za skeniranje, bez sidebar navigacije jer se otvara na mobitelu.
// Student je vec ulogovan preko Keycloak-a prije nego stranica i mountuje
// (onLoad: "login-required", vidi main.jsx/keycloak.js), pa se email uzima
// direktno iz tokena - student ga ne unosi rucno. Token ne mora sadrzati
// email claim (zavisi od Keycloak konfiguracije), zato je preferred_username
// fallback.
function ScanStranica() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [userIdentifier, setUserIdentifier] = useState(
    keycloak?.tokenParsed?.email || keycloak?.tokenParsed?.preferred_username || null
  );

  const [submitting, setSubmitting] = useState(true);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const submittedTokenRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    const resolveUserIdentifier = async () => {
      const parsed = keycloak?.tokenParsed || keycloak?.idTokenParsed;
      if (parsed?.email || parsed?.preferred_username) {
        setUserIdentifier(parsed.email || parsed.preferred_username);
        return;
      }

      if (!keycloak?.authenticated) {
        setUserIdentifier(null);
        return;
      }

      try {
        const userInfo = await keycloak.loadUserInfo();
        if (!cancelled) {
          setUserIdentifier(userInfo?.email || userInfo?.preferred_username || null);
        }
      } catch {
        if (!cancelled) {
          setUserIdentifier(null);
        }
      }
    };

    resolveUserIdentifier();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!token || submittedTokenRef.current === token) return;
    submittedTokenRef.current = token;

    if (!userIdentifier) {
      setSubmitting(false);
      setError("Keycloak nalog nema podešen email ili korisničko ime. Obratite se administratoru.");
      return;
    }

    setSubmitting(true);
    setError(null);

    checkIn(token, userIdentifier)
      .then(setResult)
      .catch((err) => setError(ERROR_MESSAGES_BY_STATUS[err.status] || DEFAULT_ERROR_MESSAGE))
      .finally(() => setSubmitting(false));
  }, [token, userIdentifier]);

  const handleSwitchAccount = () => {
    if (keycloak?.authenticated) {
      keycloak.logout({
        redirectUri: window.location.origin,
        postLogoutRedirectUri: window.location.origin,
      });
      return;
    }

    keycloak?.login({
      redirectUri: window.location.origin,
    });
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-accent)] px-4">
        <div className="card w-full max-w-sm p-8">
          <ErrorMessage message="Nevažeći link. Skenirajte QR kod ponovo." />
          <button
            onClick={handleSwitchAccount}
            className="btn-secondary mt-4 w-full"
          >
            {keycloak?.authenticated ? "Odjava i promijeni račun" : "Prijavi se"}
          </button>
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-accent)] px-4">
        <div className="card w-full max-w-sm p-8">
          <SuccessMessage message="Prisustvo evidentirano">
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
        <p className="text-[var(--color-text-secondary)] mb-6">{userIdentifier || "Provjera Keycloak naloga..."}</p>

        {submitting && <LoadingSpinner label="Evidentiranje prisustva..." />}
        {error && !submitting && (
          <div className="mt-4">
            <ErrorMessage message={error} />
          </div>
        )}

        <button
          onClick={handleSwitchAccount}
          className="btn-secondary mt-6 w-full"
        >
          {keycloak?.authenticated ? "Odjava i promijeni račun" : "Prijavi se kao student"}
        </button>
      </div>
    </div>
  );
}

export default ScanStranica;

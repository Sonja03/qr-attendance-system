import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import keycloak, { initKeycloak, isKeycloakReachable, keycloakUrl } from "./keycloak";
import "./style.css";

const TOKEN_REFRESH_INTERVAL_MS = 30000;
const TOKEN_MIN_VALIDITY_SECONDS = 30;

function renderApp(authEnabled) {
  createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <BrowserRouter>
        <App keycloak={keycloak} authEnabled={authEnabled} />
      </BrowserRouter>
    </React.StrictMode>
  );
}

function renderAuthUnavailable(message) {
  createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-accent)] px-4">
        <div className="card w-full max-w-md p-8 text-center space-y-4">
          <h1 className="page-title">Prijava nije dostupna</h1>
          <p className="text-sm text-[var(--color-text-secondary)]">{message}</p>
          <p className="text-xs text-[var(--color-text-secondary)] break-all">Keycloak: {keycloakUrl}</p>
          <button type="button" onClick={() => window.location.reload()} className="btn-primary w-full">
            Pokusaj ponovo
          </button>
        </div>
      </div>
    </React.StrictMode>
  );
}

function renderInsecureContextNotice() {
  const secureUrl = new URL(window.location.href);
  secureUrl.protocol = "https:";
  secureUrl.port = "";

  createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-accent)] px-4">
        <div className="card w-full max-w-md p-8 text-center space-y-4">
          <h1 className="page-title">Prijava na mobilnom uredjaju</h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Za prijavu kao student ili promjenu racuna otvorite aplikaciju preko HTTPS adrese.
          </p>
          <a href={secureUrl.toString()} className="btn-primary w-full">
            Otvori sigurnu adresu
          </a>
        </div>
      </div>
    </React.StrictMode>
  );
}

async function bootstrap() {
  if (!window.isSecureContext) {
    console.error("Aplikacija nije otvorena u sigurnom kontekstu. Otvorite je preko HTTPS adrese.");
    renderInsecureContextNotice();
    return;
  }

  if (!(await isKeycloakReachable())) {
    console.error("Keycloak nije dostupan.");
    renderAuthUnavailable(
      "Keycloak server nije dostupan sa ove adrese. Provjerite da je sistem otvoren preko HTTPS IP adrese laptopa i da su Docker servisi pokrenuti."
    );
    return;
  }

  try {
    await initKeycloak();
    setInterval(() => {
      keycloak.updateToken(TOKEN_MIN_VALIDITY_SECONDS).catch(() => keycloak.login());
    }, TOKEN_REFRESH_INTERVAL_MS);
    renderApp(true);
  } catch (error) {
    console.error("Keycloak inicijalizacija nije uspjela.", error);
    renderAuthUnavailable(
      "Keycloak prijava nije uspjela. Najcesci uzrok su redirect URI/Web Origins podesavanja za trenutnu IP adresu."
    );
  }
}

bootstrap();

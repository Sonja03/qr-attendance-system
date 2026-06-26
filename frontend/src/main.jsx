import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import keycloak, { initKeycloak, isKeycloakReachable } from "./keycloak";
import "./style.css";

const TOKEN_REFRESH_INTERVAL_MS = 30000;
const TOKEN_MIN_VALIDITY_SECONDS = 30;

function mountApp(authEnabled) {
  createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <BrowserRouter>
        <App keycloak={keycloak} authEnabled={authEnabled} />
      </BrowserRouter>
    </React.StrictMode>
  );
}

async function bootstrap() {
  // Web Crypto API (koji Keycloak koristi za PKCE) zahtijeva siguran kontekst.
  // Siguran kontekst je: HTTPS ili http://localhost. HTTP + IP adresa nije siguran.
  if (!window.isSecureContext) {
    console.error(
      "Aplikacija nije otvorena u sigurnom kontekstu (HTTPS ili localhost). " +
      "Keycloak autentifikacija nije dostupna. " +
      `Otvorite: https://${window.location.hostname}`
    );
    mountApp(false);
    return;
  }

  // Provjeri dostupnost Keycloak servera prije init() - login-required radi
  // window.location redirekciju koja se ne moze uhvatiti ako server ne odgovori.
  if (!(await isKeycloakReachable())) {
    console.error("Keycloak nije dostupan, pokrećem aplikaciju bez autentifikacije.");
    mountApp(false);
    return;
  }

  try {
    await initKeycloak();
    setInterval(() => {
      keycloak.updateToken(TOKEN_MIN_VALIDITY_SECONDS).catch(() => keycloak.login());
    }, TOKEN_REFRESH_INTERVAL_MS);
    mountApp(true);
  } catch (error) {
    console.error("Keycloak inicijalizacija neuspješna, pokrećem aplikaciju bez autentifikacije.", error);
    mountApp(false);
  }
}

bootstrap();

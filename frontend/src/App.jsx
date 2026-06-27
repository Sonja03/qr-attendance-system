import { Routes, Route, Navigate } from "react-router-dom";

import Layout from "./components/Layout";

import PregledPredmeta from "./pages/PregledPredmeta";
import DetaljiPredmeta from "./pages/DetaljiPredmeta";
import UploadListe from "./pages/UploadListe";
import KreiranjeSesije from "./pages/KreiranjeSesije";
import AktivnaSesija from "./pages/AktivnaSesija";
import PrijaveSesije from "./pages/PrijaveSesije";
import ScanStranica from "./pages/ScanStranica";
import Analitika from "./pages/Analitika";
import Export from "./pages/Export";

const EMPLOYEE_ROLES = ["employee", "zaposleni", "teacher", "assistant", "demonstrator"];
const STUDENT_ROLE = "student";

function getRoles(keycloak) {
  const realmRoles = keycloak?.realmAccess?.roles ?? [];
  const clientId = import.meta.env.VITE_KEYCLOAK_CLIENT_ID;
  const clientRoles = keycloak?.resourceAccess?.[clientId]?.roles ?? [];
  return [...realmRoles, ...clientRoles].map((role) => role.toLowerCase());
}

// Kada je auth dostupan (authEnabled): zaposleni vide punu navigaciju, studenti
// samo stranicu za skeniranje. Kada Keycloak nije dostupan, aplikacija se
// prikazuje bez ogranicenja uloga (vidi main.jsx fallback).
function App({ keycloak, authEnabled }) {
  if (authEnabled && !keycloak?.authenticated) {
    keycloak?.login();
    return null;
  }

  const roles = authEnabled ? getRoles(keycloak) : [];
  const isEmployee = roles.some((role) => EMPLOYEE_ROLES.includes(role));
  const isStudentOnly = authEnabled && !isEmployee && roles.includes(STUDENT_ROLE);
  const canUseEmployeePages = !authEnabled || isEmployee;

  if (isStudentOnly || !canUseEmployeePages) {
    return (
      <Routes>
        <Route path="/scan" element={<ScanStranica />} />
        <Route path="*" element={<Navigate to="/scan" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Navigate to={isEmployee ? "/upload" : "/predmeti"} replace />} />
      <Route path="/scan" element={<ScanStranica />} />

      <Route
        path="/upload"
        element={
          <Layout>
            <UploadListe />
          </Layout>
        }
      />
      <Route
        path="/predmeti"
        element={
          <Layout>
            <PregledPredmeta />
          </Layout>
        }
      />
      <Route
        path="/predmeti/:id"
        element={
          <Layout>
            <DetaljiPredmeta />
          </Layout>
        }
      />
      <Route
        path="/predmeti/:id/upload"
        element={
          <Layout>
            <UploadListe />
          </Layout>
        }
      />
      <Route
        path="/predmeti/:id/sesija/nova"
        element={
          <Layout>
            <KreiranjeSesije />
          </Layout>
        }
      />
      <Route
        path="/sesija/:id/aktivna"
        element={
          <Layout>
            <AktivnaSesija />
          </Layout>
        }
      />
      <Route
        path="/sesija/:id/prijave"
        element={
          <Layout>
            <PrijaveSesije />
          </Layout>
        }
      />
      <Route
        path="/analitika"
        element={
          <Layout>
            <Analitika />
          </Layout>
        }
      />
      <Route
        path="/export"
        element={
          <Layout>
            <Export />
          </Layout>
        }
      />
    </Routes>
  );
}

export default App;

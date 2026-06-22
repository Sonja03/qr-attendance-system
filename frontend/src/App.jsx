import { Routes, Route, Navigate } from "react-router-dom";

import Layout from "./components/Layout";

import Login from "./pages/Login";
import PregledPredmeta from "./pages/PregledPredmeta";
import DetaljiPredmeta from "./pages/DetaljiPredmeta";
import UploadListe from "./pages/UploadListe";
import KreiranjeSesije from "./pages/KreiranjeSesije";
import AktivnaSesija from "./pages/AktivnaSesija";
import PrijaveSesije from "./pages/PrijaveSesije";
import ScanStranica from "./pages/ScanStranica";
import Analitika from "./pages/Analitika";
import Export from "./pages/Export";

// Login i Scan idu bez sidebar navigacije, ostalo ide kroz Layout
function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/scan" element={<ScanStranica />} />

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

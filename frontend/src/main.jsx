import React from "react";
import { createRoot } from "react-dom/client";

import "./style.css";

function App() {
  return <main>Evidencija prisustva putem QR koda</main>;
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

import { useState } from "react";
import { useParams } from "react-router-dom";

function UploadListe() {
  const { id } = useParams();
  const [fajl, setFajl] = useState(null);

  const handleUpload = () => {
    // TODO: poslati fajl na backend kad endpoint bude spreman
    console.log("Upload liste za predmet", id, fajl);
  };

  return (
    <div>
      <h1 className="page-title mb-6">Upload evidencione liste</h1>

      <div className="card p-6 max-w-md">
        <label className="field-label">Izaberi fajl</label>
        <input
          type="file"
          accept=".xlsx,.csv"
          onChange={(e) => setFajl(e.target.files[0])}
          className="input-field mb-2 cursor-pointer file:mr-4 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-[var(--color-accent)] file:text-white file:font-medium file:cursor-pointer hover:file:bg-[var(--color-accent-dark)]"
        />
        <p className="text-xs text-[var(--color-text-secondary)] mb-4">
          Očekivani format: .xlsx ili .csv, sa kolonama ime, prezime, broj indeksa i email.
        </p>
        <button onClick={handleUpload} className="btn-primary">
          Uploaduj
        </button>
      </div>
    </div>
  );
}

export default UploadListe;

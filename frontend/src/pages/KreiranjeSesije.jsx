import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

function KreiranjeSesije() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [forma, setForma] = useState({
    tip: "Predavanje",
    datum: "",
    pocetak: "",
    kraj: "",
    grupa: 1
  });

  const handleChange = (polje) => (e) => {
    setForma({ ...forma, [polje]: e.target.value });
  };

  const handleKreiraj = () => {
    // TODO: poslati podatke na backend, ovo je samo mock
    console.log("Nova sesija za predmet", id, forma);
    navigate(`/sesija/1/aktivna`);
  };

  return (
    <div>
      <h1 className="page-title mb-6">Kreiranje nove sesije</h1>

      <div className="card p-6 max-w-md space-y-4">
        <div>
          <label className="field-label">Tip aktivnosti</label>
          <select
            value={forma.tip}
            onChange={handleChange("tip")}
            className="input-field"
          >
            <option>Predavanje</option>
            <option>Auditorne vježbe</option>
            <option>Laboratorijske vježbe</option>
          </select>
        </div>

        <div>
          <label className="field-label">Datum</label>
          <input
            type="date"
            value={forma.datum}
            onChange={handleChange("datum")}
            className="input-field"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="field-label">Početak</label>
            <input
              type="time"
              value={forma.pocetak}
              onChange={handleChange("pocetak")}
              className="input-field"
            />
          </div>
          <div>
            <label className="field-label">Kraj</label>
            <input
              type="time"
              value={forma.kraj}
              onChange={handleChange("kraj")}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="field-label">Broj grupe</label>
          <input
            type="number"
            min="1"
            value={forma.grupa}
            onChange={handleChange("grupa")}
            className="input-field"
          />
        </div>

        <button onClick={handleKreiraj} className="btn-primary w-full">
          Kreiraj sesiju
        </button>
      </div>
    </div>
  );
}

export default KreiranjeSesije;

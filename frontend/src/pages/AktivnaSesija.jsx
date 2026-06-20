import { useParams, useNavigate } from "react-router-dom";

// mock lista prijavljenih, kasnije ovo stize uzivo preko backend konekcije
const prisutni = [
  { ime: "Ana Kovačević", vrijeme: "10:01" },
  { ime: "Marko Petrović", vrijeme: "10:02" },
  { ime: "Jovana Simić", vrijeme: "10:03" },
  { ime: "Stefan Đorđević", vrijeme: "10:05" },
  { ime: "Milica Lazić", vrijeme: "10:06" }
];

function AktivnaSesija() {
  const { id } = useParams();
  const navigate = useNavigate();

  const handleZatvori = () => {
    // TODO: poslati zahtjev backendu za zatvaranje sesije
    console.log("Zatvaranje sesije", id);
    navigate("/predmeti");
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="page-title">Aktivna sesija</h1>
        <button onClick={handleZatvori} className="btn-danger">
          Zatvori sesiju
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card aspect-square max-w-sm flex items-center justify-center bg-[var(--color-primary)] border-4 border-[var(--color-accent)] border-dashed animate-pulse-border">
          <span className="text-white/80 font-medium tracking-wide">QR Kod</span>
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75 animate-ping" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500" />
            </span>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Broj prisutnih:{" "}
              <span className="font-bold text-[var(--color-text)]">{prisutni.length}</span>
            </p>
          </div>

          {prisutni.length === 0 ? (
            <p className="text-sm text-[var(--color-text-secondary)] text-center py-8">
              Još nema prijavljenih studenata.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {prisutni.map((student) => (
                <li key={student.ime} className="py-2.5 flex justify-between items-center text-sm">
                  <span className="flex items-center gap-2 text-[var(--color-text)]">
                    <span className="h-2 w-2 rounded-full bg-green-500" />
                    {student.ime}
                  </span>
                  <span className="text-[var(--color-text-secondary)]">{student.vrijeme}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export default AktivnaSesija;

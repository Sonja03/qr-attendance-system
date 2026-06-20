import { useNavigate } from "react-router-dom";

// mock podaci, kasnije dolaze sa backenda
const predmeti = [
  {
    id: 1,
    naziv: "Programiranje i strukture podataka",
    sifra: "PSP101",
    program: "Računarstvo i informatika",
    godina: 1
  },
  {
    id: 2,
    naziv: "Inženjerstvo softvera",
    sifra: "PISIO202",
    program: "Računarstvo i informatika",
    godina: 2
  },
  {
    id: 3,
    naziv: "Baze podataka",
    sifra: "BP303",
    program: "Računarstvo i informatika",
    godina: 2
  }
];

function PregledPredmeta() {
  const navigate = useNavigate();

  return (
    <div>
      <h1 className="page-title mb-6">Moji predmeti</h1>

      {predmeti.length === 0 ? (
        <div className="empty-state">Nema predmeta za prikaz.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {predmeti.map((predmet) => (
            <div key={predmet.id} className="card-hover overflow-hidden flex flex-col">
              <div className="h-1.5 bg-[var(--color-accent)]" />
              <div className="p-5 flex flex-col flex-1">
                <span className="badge self-start mb-3">{predmet.program}</span>
                <h2 className="text-lg font-bold text-[var(--color-text)] mb-2">
                  {predmet.naziv}
                </h2>
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Šifra: {predmet.sifra}
                </p>
                <p className="text-sm text-[var(--color-text-secondary)] mb-5">
                  Godina: {predmet.godina}
                </p>
                <button
                  onClick={() => navigate(`/predmeti/${predmet.id}`)}
                  className="btn-primary mt-auto w-full"
                >
                  Otvori
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default PregledPredmeta;

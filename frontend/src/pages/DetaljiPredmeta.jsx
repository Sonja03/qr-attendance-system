import { useParams, useNavigate } from "react-router-dom";

// mock studenti, kasnije se ucitavaju sa backenda po id-u predmeta
const studenti = [
  { ime: "Ana", prezime: "Kovačević", indeks: "RI-15/22", email: "ana.kovacevic@stu.edu" },
  { ime: "Marko", prezime: "Petrović", indeks: "RI-22/22", email: "marko.petrovic@stu.edu" },
  { ime: "Jovana", prezime: "Simić", indeks: "RI-08/22", email: "jovana.simic@stu.edu" },
  { ime: "Stefan", prezime: "Đorđević", indeks: "RI-31/22", email: "stefan.djordjevic@stu.edu" },
  { ime: "Milica", prezime: "Lazić", indeks: "RI-19/22", email: "milica.lazic@stu.edu" }
];

function DetaljiPredmeta() {
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <div>
      <h1 className="page-title mb-1">Inženjerstvo softvera</h1>
      <p className="text-[var(--color-text-secondary)] mb-6">ID predmeta: {id}</p>

      <div className="card p-6 mb-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <p className="text-sm text-[var(--color-text-secondary)]">Šifra</p>
          <p className="font-semibold text-[var(--color-text)]">PISIO202</p>
        </div>
        <div>
          <p className="text-sm text-[var(--color-text-secondary)]">Studijski program</p>
          <p className="font-semibold text-[var(--color-text)]">Računarstvo i informatika</p>
        </div>
        <div>
          <p className="text-sm text-[var(--color-text-secondary)]">Semestar</p>
          <p className="font-semibold text-[var(--color-text)]">Ljetni</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-6">
        <button
          onClick={() => navigate(`/predmeti/${id}/upload`)}
          className="btn-primary"
        >
          Upload liste
        </button>
        <button
          onClick={() => navigate(`/predmeti/${id}/sesija/nova`)}
          className="btn-primary"
        >
          Nova sesija
        </button>
      </div>

      {studenti.length === 0 ? (
        <div className="empty-state">Nema studenata za prikaz.</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--color-primary)] text-white">
              <tr>
                <th className="px-4 py-3 font-semibold">Ime</th>
                <th className="px-4 py-3 font-semibold">Prezime</th>
                <th className="px-4 py-3 font-semibold">Broj indeksa</th>
                <th className="px-4 py-3 font-semibold">Email</th>
              </tr>
            </thead>
            <tbody>
              {studenti.map((s, i) => (
                <tr
                  key={s.indeks}
                  className={`border-t border-slate-100 transition-colors hover:bg-blue-50 ${
                    i % 2 === 1 ? "bg-slate-50/70" : ""
                  }`}
                >
                  <td className="px-4 py-3">{s.ime}</td>
                  <td className="px-4 py-3">{s.prezime}</td>
                  <td className="px-4 py-3">{s.indeks}</td>
                  <td className="px-4 py-3">{s.email}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default DetaljiPredmeta;

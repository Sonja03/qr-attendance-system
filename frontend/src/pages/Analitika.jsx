// mock podaci za analitiku, kasnije se racunaju na backendu
const statistike = [
  { naziv: "Ukupno studenata", vrijednost: 142, ikona: "👥", boja: "bg-blue-50 text-blue-600" },
  { naziv: "Prosječno prisustvo", vrijednost: "78%", ikona: "📈", boja: "bg-emerald-50 text-emerald-600" },
  { naziv: "Sesija održano", vrijednost: 24, ikona: "🗓️", boja: "bg-amber-50 text-amber-600" }
];

const prisustvoStudenata = [
  { ime: "Ana Kovačević", indeks: "RI-15/22", postotak: "92%" },
  { ime: "Marko Petrović", indeks: "RI-22/22", postotak: "85%" },
  { ime: "Jovana Simić", indeks: "RI-08/22", postotak: "70%" },
  { ime: "Stefan Đorđević", indeks: "RI-31/22", postotak: "64%" },
  { ime: "Milica Lazić", indeks: "RI-19/22", postotak: "88%" }
];

function Analitika() {
  return (
    <div>
      <h1 className="page-title mb-6">Analitika prisustva</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {statistike.map((stat) => (
          <div key={stat.naziv} className="card-hover p-5 flex items-center gap-4">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0 ${stat.boja}`}
            >
              {stat.ikona}
            </div>
            <div>
              <p className="text-sm text-[var(--color-text-secondary)]">{stat.naziv}</p>
              <p className="text-2xl font-bold text-[var(--color-primary)]">{stat.vrijednost}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="card p-5 mb-6">
        <p className="text-sm font-semibold text-[var(--color-text)] mb-3">
          Trend prisustva tokom semestra
        </p>
        <div
          className="rounded-lg h-48 flex items-center justify-center text-[var(--color-text-secondary)] text-sm"
          style={{
            backgroundImage:
              "linear-gradient(to right, #e2e8f0 1px, transparent 1px), linear-gradient(to top, #e2e8f0 1px, transparent 1px)",
            backgroundSize: "12.5% 25%",
            backgroundColor: "#f8fafc"
          }}
        >
          Placeholder za grafik
        </div>
      </div>

      {prisustvoStudenata.length === 0 ? (
        <div className="empty-state">Nema podataka o prisustvu.</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--color-primary)] text-white">
              <tr>
                <th className="px-4 py-3 font-semibold">Ime i prezime</th>
                <th className="px-4 py-3 font-semibold">Broj indeksa</th>
                <th className="px-4 py-3 font-semibold">Prisustvo</th>
              </tr>
            </thead>
            <tbody>
              {prisustvoStudenata.map((s, i) => (
                <tr
                  key={s.indeks}
                  className={`border-t border-slate-100 transition-colors hover:bg-blue-50 ${
                    i % 2 === 1 ? "bg-slate-50/70" : ""
                  }`}
                >
                  <td className="px-4 py-3">{s.ime}</td>
                  <td className="px-4 py-3">{s.indeks}</td>
                  <td className="px-4 py-3">{s.postotak}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default Analitika;

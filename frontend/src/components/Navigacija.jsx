import { NavLink } from "react-router-dom";

// linkovi ka glavnim stranicama, detalji predmeta/sesije se otvaraju iz samih stranica
const stavke = [
  { put: "/upload", naziv: "Upload", ikona: "📥" },
  { put: "/predmeti", naziv: "Predmeti", ikona: "📚" },
  { put: "/analitika", naziv: "Analitika", ikona: "📊" },
  { put: "/export", naziv: "Export", ikona: "📤" }
];

function Navigacija() {
  return (
    <aside className="fixed bottom-0 left-0 right-0 z-30 bg-[var(--color-primary)] shadow-[0_-4px_16px_rgba(0,0,0,0.12)] md:static md:bottom-auto md:left-auto md:right-auto md:h-screen md:w-64 md:flex-shrink-0 md:shadow-none flex flex-row md:flex-col">
      <div className="hidden md:flex items-center gap-3 px-6 py-6 border-b border-white/10">
        <span className="text-2xl">🎓</span>
        <div>
          <p className="text-white font-bold text-lg leading-tight">EviDen</p>
          <p className="text-white/50 text-xs">Evidencija prisustva</p>
        </div>
      </div>
      <nav className="flex flex-row md:flex-col w-full md:p-4 md:gap-1">
        {stavke.map((stavka) => (
          <NavLink
            key={stavka.put}
            to={stavka.put}
            className={({ isActive }) =>
              `flex-1 md:flex-none flex flex-col md:flex-row items-center justify-center md:justify-start gap-1 md:gap-3 px-2 py-2.5 md:px-4 md:py-3 text-xs md:text-sm font-medium rounded-lg transition-colors duration-150 ${
                isActive
                  ? "bg-[var(--color-accent)] text-white"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            <span className="text-lg md:text-base">{stavka.ikona}</span>
            <span>{stavka.naziv}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

export default Navigacija;

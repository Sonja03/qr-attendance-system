import Navigacija from "./Navigacija";

// wrapper za sve stranice osim Login i Scan, sadrzi sidebar navigaciju
function Layout({ children }) {
  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--color-bg)]">
      <Navigacija />
      <main className="flex-1 p-4 pb-24 md:p-8 md:pb-8">{children}</main>
    </div>
  );
}

export default Layout;

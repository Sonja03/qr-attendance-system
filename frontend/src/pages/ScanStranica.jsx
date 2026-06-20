// stranica za skeniranje, bez sidebar navigacije jer se otvara na mobitelu
function ScanStranica() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-accent)] px-4 text-center">
      <div className="w-64 h-64 max-w-full rounded-2xl flex items-center justify-center mb-6 bg-[var(--color-primary)]/80 border-4 border-dashed border-white/40 animate-pulse-border">
        <span className="text-white/80 font-medium px-4">
          Kamera - skeniranje QR koda
        </span>
      </div>
      <p className="text-white/90 font-medium">
        Skenirajte QR kod da evidentirate prisustvo
      </p>
    </div>
  );
}

export default ScanStranica;

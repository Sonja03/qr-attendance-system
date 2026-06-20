function Export() {
  // TODO: pozvati pravi export endpoint kad backend bude spreman
  const handleExport = (tip, format) => {
    console.log(`Export - ${tip} - ${format}`);
  };

  return (
    <div>
      <h1 className="page-title mb-6">Export podataka</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 max-w-2xl">
        <div className="card p-5">
          <h2 className="font-bold text-[var(--color-text)] mb-4">Export po sesiji</h2>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => handleExport("po sesiji", "Excel")}
              className="btn-primary"
            >
              Export Excel
            </button>
            <button
              onClick={() => handleExport("po sesiji", "PDF")}
              className="btn-secondary"
            >
              Export PDF
            </button>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="font-bold text-[var(--color-text)] mb-4">Kumulativni export</h2>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => handleExport("kumulativni", "Excel")}
              className="btn-primary"
            >
              Export Excel
            </button>
            <button
              onClick={() => handleExport("kumulativni", "PDF")}
              className="btn-secondary"
            >
              Export PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Export;

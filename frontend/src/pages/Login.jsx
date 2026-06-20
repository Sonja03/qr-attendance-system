// login stranica, bez sidebar navigacije
function Login() {
  const handlePrijava = () => {
    // TODO: zamijeniti pravom OAuth2/Keycloak prijavom kasnije
    console.log("Prijava institucionalnim nalogom");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-accent)] px-4">
      <div className="card w-full max-w-sm p-10 text-center animate-fade-in">
        <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-[var(--color-primary)] flex items-center justify-center text-3xl shadow-md">
          🎓
        </div>
        <h1 className="text-3xl font-extrabold text-[var(--color-primary)] mb-1">EviDen</h1>
        <p className="text-[var(--color-text-secondary)] mb-8">Evidencija prisustva</p>
        <button onClick={handlePrijava} className="btn-primary w-full">
          Prijavi se institucionalnim nalogom
        </button>
      </div>
    </div>
  );
}

export default Login;

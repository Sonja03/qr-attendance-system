function SuccessMessage({ message, children }) {
  return (
    <div className="rounded-lg border border-pink-200 bg-pink-50 text-pink-800 px-4 py-3">
      {message && <p className="font-semibold mb-2">{message}</p>}
      {children}
    </div>
  );
}

export default SuccessMessage;

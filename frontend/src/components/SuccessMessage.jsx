function SuccessMessage({ message, children }) {
  return (
    <div className="rounded-lg border border-green-200 bg-green-50 text-green-800 px-4 py-3">
      {message && <p className="font-semibold mb-2">{message}</p>}
      {children}
    </div>
  );
}

export default SuccessMessage;

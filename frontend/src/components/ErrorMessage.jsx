function ErrorMessage({ message }) {
  if (!message) return null;

  return (
    <div className="rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-sm px-4 py-3">
      {message}
    </div>
  );
}

export default ErrorMessage;

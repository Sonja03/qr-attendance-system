function ErrorMessage({ message }) {
  if (!message) return null;

  return (
    <div className="rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">
      {message}
    </div>
  );
}

export default ErrorMessage;

function LoadingSpinner({ label = "Učitavanje..." }) {
  return (
    <div className="flex items-center gap-3 text-sm text-[var(--color-text-secondary)] py-2">
      <span className="h-5 w-5 rounded-full border-2 border-[var(--color-accent)] border-t-transparent animate-spin" />
      {label}
    </div>
  );
}

export default LoadingSpinner;

import { AlertCircle, RotateCw } from 'lucide-react';

export default function ErrorMessage({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-4 rounded-2xl border border-rose-400/15 bg-rose-400/[0.06] p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertCircle aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-rose-300" />
        <div>
          <h2 className="font-semibold text-rose-100">We couldn't load the movies</h2>
          <p className="mt-1 text-sm text-rose-100/70">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center gap-2 rounded-full border border-rose-200/20 px-4 py-2 text-sm font-medium text-rose-100 hover:bg-rose-200/10"
        >
          <RotateCw size={15} />
          Try again
        </button>
      )}
    </div>
  );
}

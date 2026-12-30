import { Clapperboard } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function EmptyState({
  title = 'No movies found',
  message = 'Try a different search or adjust your filters.',
  action = 'Browse all movies',
}) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#f04438]/10 text-[#f04438]">
        <Clapperboard size={25} />
      </span>
      <h2 className="mt-5 text-lg font-semibold text-white">{title}</h2>
      <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">{message}</p>
      <Link
        to="/movies"
        className="mt-5 rounded-full border border-white/10 px-4 py-2 text-sm font-medium text-slate-200 hover:border-white/20 hover:bg-white/5"
      >
        {action}
      </Link>
    </div>
  );
}

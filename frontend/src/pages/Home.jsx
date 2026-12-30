import { useEffect, useState } from 'react';
import { Clapperboard, Film, Sparkles } from 'lucide-react';
import { getHealthStatus } from '../services/api.js';

export default function Home() {
  const [connection, setConnection] = useState({
    state: 'loading',
    message: 'Checking backend connection',
  });

  useEffect(() => {
    const controller = new AbortController();

    getHealthStatus(controller.signal)
      .then((health) => {
        setConnection({ state: 'connected', message: health.message });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setConnection({ state: 'disconnected', message: error.message });
        }
      });

    return () => controller.abort();
  }, []);

  const statusStyles = {
    loading: 'bg-amber-400/10 text-amber-200 ring-amber-200/20',
    connected: 'bg-emerald-400/10 text-emerald-200 ring-emerald-200/20',
    disconnected: 'bg-rose-400/10 text-rose-200 ring-rose-200/20',
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/70 via-[#080b14] to-[#080b14]"
      />
      <section className="relative w-full max-w-3xl text-center">
        <div className="mx-auto mb-8 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-amber-300 shadow-2xl shadow-indigo-950/50">
          <Clapperboard aria-hidden="true" size={30} />
        </div>

        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-300/15 bg-indigo-300/5 px-4 py-2 text-sm font-medium text-indigo-200">
          <Sparkles aria-hidden="true" size={15} />
          Your next favorite movie starts here
        </p>

        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-6xl">
          Movie Recommendation System
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-slate-400 sm:text-lg">
          A little movie discovery experience is on its way. Find something
          great to watch, one genre at a time.
        </p>

        <div className="mt-10 inline-flex max-w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left">
          <span
            aria-hidden="true"
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              connection.state === 'connected'
                ? 'bg-emerald-400'
                : connection.state === 'disconnected'
                  ? 'bg-rose-400'
                  : 'animate-pulse bg-amber-300'
            }`}
          />
          <span
            role="status"
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusStyles[connection.state]}`}
          >
            {connection.state === 'loading'
              ? 'Checking'
              : connection.state === 'connected'
                ? 'Backend connected'
                : 'Backend disconnected'}
          </span>
          <span className="truncate text-sm text-slate-400">
            {connection.message}
          </span>
        </div>

        <div className="mt-16 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Film aria-hidden="true" size={16} />
          <span>Built for movie lovers</span>
        </div>
      </section>
    </main>
  );
}

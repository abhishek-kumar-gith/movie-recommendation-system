import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import ErrorMessage from '../components/ErrorMessage.jsx';
import LoadingSkeleton from '../components/LoadingSkeleton.jsx';
import PersonalizedMovieSection from '../components/PersonalizedMovieSection.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getPersonalizedRecommendations } from '../services/api.js';

export default function Recommendations() {
  const { user, loading: authLoading, personalizationVersion } = useAuth();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user?.onboardingCompleted) {
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setLoading(true);
    getPersonalizedRecommendations(24, controller.signal)
      .then(setResult)
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [user, personalizationVersion]);

  if (authLoading) {
    return <div className="mx-auto max-w-5xl px-5 py-16"><LoadingSkeleton count={2} /></div>;
  }
  if (user && !user.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }
  if (!user) {
    return (
      <section className="mx-auto flex min-h-[65vh] max-w-3xl flex-col items-center justify-center px-5 py-16 text-center sm:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff766b]">A better way to browse</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Recommendations made personal
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-slate-400">
          Sign in and choose the genres, languages, and minimum rating you enjoy.
          Your picks will adapt to your movie likes, dislikes, and watchlist.
        </p>
        <div className="mt-8 flex gap-3">
          <Link to="/login" className="rounded-full border border-white/15 px-5 py-3 text-sm font-semibold text-white hover:bg-white/5">
            Sign in
          </Link>
          <Link to="/register" className="rounded-full bg-[#f04438] px-5 py-3 text-sm font-bold text-white hover:bg-[#ff594d]">
            Create account
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[1400px] px-5 py-12 sm:px-8 sm:py-16 xl:px-12">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff766b]">Your movie match</p>
      <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">Recommended for You</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
        Match scores are transparent heuristic estimates from your preferences,
        movie ratings, and recent activity—not probabilities or machine-learning predictions.
      </p>
      {error && <div className="mt-6"><ErrorMessage message={error} /></div>}
      {result?.fallback && (
        <p className="mt-6 rounded-xl border border-[#f6bd4b]/20 bg-[#f6bd4b]/[0.06] px-4 py-3 text-sm text-amber-100">
          {result.message}{' '}
          <Link to="/profile" className="font-semibold underline">Choose preferences</Link>
        </p>
      )}
      <div className="mt-8">
        {loading ? (
          <LoadingSkeleton />
        ) : (
          <PersonalizedMovieSection
            items={result?.data ?? []}
            title={result?.fallback ? 'Top-rated movies from the catalog' : 'Picked for your taste'}
            empty={result?.message || 'No recommendations are available.'}
          />
        )}
      </div>
    </section>
  );
}

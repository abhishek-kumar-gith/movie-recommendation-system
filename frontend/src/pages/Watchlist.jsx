import { useEffect, useState } from 'react';
import { BookmarkX } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import LoadingSkeleton from '../components/LoadingSkeleton.jsx';
import MovieCard from '../components/MovieCard.jsx';
import { removeFromWatchlist, getWatchlist } from '../services/api.js';

export default function Watchlist() {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getWatchlist(controller.signal)
      .then((entries) => setMovies(entries.map((entry) => entry.movie)))
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [refreshKey]);

  async function remove(movieId) {
    await removeFromWatchlist(movieId);
    setRefreshKey((key) => key + 1);
  }

  return (
    <section className="mx-auto max-w-[1400px] px-5 py-12 sm:px-8 sm:py-16 xl:px-12">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff766b]">Your saved picks</p>
      <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">My watchlist</h1>
      <p className="mt-2 text-sm text-slate-400">Movies you have saved for later.</p>
      {error && <div className="mt-6"><ErrorMessage message={error} /></div>}
      <div className="mt-8">
        {loading ? (
          <LoadingSkeleton />
        ) : movies.length ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
            {movies.map((movie) => (
              <div key={movie.movieId}>
                <MovieCard movie={movie} />
                <button
                  type="button"
                  onClick={() => remove(movie.movieId).catch((requestError) => setError(requestError.message))}
                  className="mt-2 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-rose-300"
                >
                  <BookmarkX size={15} /> Remove from watchlist
                </button>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Your watchlist is waiting"
            message="Save movies from their detail page and they will appear here."
            action="Explore movies"
          />
        )}
      </div>
    </section>
  );
}

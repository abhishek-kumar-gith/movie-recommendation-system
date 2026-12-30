import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Clock3, Languages, Star } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import ErrorMessage from '../components/ErrorMessage.jsx';
import LoadingSkeleton from '../components/LoadingSkeleton.jsx';
import MoviePoster from '../components/MoviePoster.jsx';
import MovieInteractions from '../components/MovieInteractions.jsx';
import PersonalizedMovieSection from '../components/PersonalizedMovieSection.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getMovie, getSimilarMovies, recordMovieView } from '../services/api.js';

export default function MovieDetails() {
  const { movieId } = useParams();
  const { user } = useAuth();
  const [movie, setMovie] = useState(null);
  const [similarMovies, setSimilarMovies] = useState([]);
  const [similarError, setSimilarError] = useState('');
  const [activityError, setActivityError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    getMovie(movieId, controller.signal)
      .then((result) => {
        setMovie(result);
        setError('');
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setMovie(null);
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [movieId, retryKey]);

  useEffect(() => {
    if (!user || !movie) return undefined;
    const controller = new AbortController();
    recordMovieView(movie.movieId, controller.signal).catch((requestError) => {
      if (!controller.signal.aborted) setActivityError(requestError.message);
    });
    return () => controller.abort();
  }, [movie, user?.id]);

  useEffect(() => {
    const controller = new AbortController();
    getSimilarMovies(movieId, controller.signal)
      .then(setSimilarMovies)
      .catch((requestError) => {
        if (!controller.signal.aborted) setSimilarError(requestError.message);
      });
    return () => controller.abort();
  }, [movieId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1400px] px-5 py-12 sm:px-8 xl:px-12">
        <LoadingSkeleton count={1} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
        <ErrorMessage message={error} onRetry={() => setRetryKey((key) => key + 1)} />
        <Link to="/movies" className="mt-5 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white">
          <ArrowLeft size={15} />
          Back to explore
        </Link>
      </div>
    );
  }

  return (
    <article className="movie-details-page mx-auto max-w-[1200px] px-5 py-10 sm:px-8 sm:py-14 xl:px-12">
      <Link
        to="/movies"
        className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-slate-400 transition hover:text-white"
      >
        <ArrowLeft size={16} />
        Back to explore
      </Link>
      <div className="grid items-start gap-9 md:grid-cols-[minmax(240px,360px)_minmax(0,1fr)] md:gap-14">
        <div className="hero-poster mx-auto aspect-[2/3] w-full max-w-[360px] overflow-hidden rounded-3xl border border-white/10 bg-[#16171d] shadow-2xl shadow-black/30">
          <MoviePoster
            title={movie.title}
            posterUrl={movie.posterUrl}
            genres={movie.genres}
            releaseYear={movie.releaseYear}
          />
        </div>
        <div className="pt-1">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff766b]">
            {movie.movieId}
          </p>
          <h1 className="mt-3 text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
            {movie.title}
          </h1>
          <div className="mt-6 flex flex-wrap gap-x-5 gap-y-3 text-sm text-slate-400">
            <span className="inline-flex items-center gap-2">
              <Star size={16} className="fill-[#f6bd4b] text-[#f6bd4b]" />
              <strong className="text-white">{Number(movie.rating).toFixed(1)}</strong>
              <span>/ 10</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <CalendarDays size={16} />
              {movie.releaseYear}
            </span>
            {movie.duration && (
              <span className="inline-flex items-center gap-2">
                <Clock3 size={16} />
                {movie.duration} min
              </span>
            )}
            {movie.language && (
              <span className="inline-flex items-center gap-2">
                <Languages size={16} />
                {movie.language}
              </span>
            )}
          </div>
          <div className="mt-7 flex flex-wrap gap-2">
            {(movie.genres ?? []).map((genre) => (
              <Link
                key={genre}
                to={`/movies?genre=${encodeURIComponent(genre)}`}
                className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-medium text-slate-300 hover:border-[#f04438]/40 hover:text-white"
              >
                {genre}
              </Link>
            ))}
          </div>
          <MovieInteractions movieId={movie.movieId} />
          {activityError && (
            <p className="mt-3 text-xs text-slate-500" role="status">
              Your detail view could not be added to activity: {activityError}
            </p>
          )}
          <section className="mt-10 max-w-2xl border-t border-white/[0.08] pt-7">
            <h2 className="text-lg font-semibold text-white">Overview</h2>
            <p className="mt-3 text-base leading-7 text-slate-400">
              {movie.description || 'No overview is available for this title yet.'}
            </p>
          </section>
        </div>
      </div>
      {similarError ? (
        <p className="mt-12 text-sm text-slate-500" role="status">
          Similar movies are temporarily unavailable.
        </p>
      ) : (
        <div className="mt-14 border-t border-white/[0.08] pt-10">
          <PersonalizedMovieSection
            eyebrow="More from the catalog"
            title="You May Also Like"
            items={similarMovies}
          />
        </div>
      )}
    </article>
  );
}

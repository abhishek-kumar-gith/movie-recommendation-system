import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { selectFeaturedMovies } from '../utils/homeMovies.js';
import AuthenticatedHomeSections from '../components/AuthenticatedHomeSections.jsx';
import CinematicHero from '../components/CinematicHero.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import MovieCarousel from '../components/MovieCarousel.jsx';
import MovieThumbnailStrip from '../components/MovieThumbnailStrip.jsx';
import SectionHeading from '../components/SectionHeading.jsx';
import { getGenres, getHealthStatus, getMovies, getPersonalizedRecommendations } from '../services/api.js';

export default function Home() {
  const { user, loading: authLoading, personalizationVersion } = useAuth();
  const [topMovies, setTopMovies] = useState([]);
  const [newMovies, setNewMovies] = useState([]);
  const [personalizedMovies, setPersonalizedMovies] = useState([]);
  const [genres, setGenres] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [connection, setConnection] = useState('checking');
  const [refreshKey, setRefreshKey] = useState(0);
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    Promise.all([
      getMovies({ limit: 12, sort: 'rating_desc' }, controller.signal),
      getMovies({ limit: 12, sort: 'year_desc' }, controller.signal),
      getGenres(controller.signal),
    ])
      .then(([topRated, recent, availableGenres]) => {
        setTopMovies(topRated.movies);
        setNewMovies(recent.movies);
        setGenres(availableGenres);
        setError('');
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    getHealthStatus(controller.signal)
      .then((health) => {
        if (!controller.signal.aborted) {
          setConnection(
            health.database?.status === 'connected' ? 'connected' : 'disconnected',
          );
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setConnection('disconnected');
      });

    return () => controller.abort();
  }, [refreshKey]);

  useEffect(() => {
    if (!user) {
      setPersonalizedMovies([]);
      return undefined;
    }

    const controller = new AbortController();
    getPersonalizedRecommendations(8, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setPersonalizedMovies(
            result.data.map((item) => ({
              ...item.movie,
              matchScore: item.matchScore,
              reasons: item.reasons,
            })),
          );
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message);
      });

    return () => controller.abort();
  }, [user, personalizationVersion]);

  const featuredMovies = useMemo(
    () => selectFeaturedMovies(user, personalizedMovies, topMovies),
    [personalizedMovies, topMovies, user],
  );

  useEffect(() => {
    setHeroIndex(0);
  }, [featuredMovies]);

  return (
    <div>
      <CinematicHero
        movies={featuredMovies}
        activeIndex={heroIndex}
        onSelect={setHeroIndex}
        paused={heroPaused}
        onPausedChange={setHeroPaused}
        personalized={Boolean(user && personalizedMovies.length)}
      />
      <MovieThumbnailStrip
        movies={featuredMovies}
        activeIndex={heroIndex % Math.max(featuredMovies.length, 1)}
        onSelect={(index) => {
          setHeroIndex(index);
          setHeroPaused(true);
        }}
      />

      <div className="mx-auto flex max-w-[1480px] justify-end px-5 pt-4 sm:px-8 xl:px-10">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${
            connection === 'connected'
              ? 'border-emerald-300/15 bg-emerald-300/[0.05] text-emerald-100/80'
              : connection === 'disconnected'
                ? 'border-rose-300/15 bg-rose-300/[0.05] text-rose-100/80'
                : 'border-white/10 bg-white/[0.03] text-slate-400'
          }`}
          role="status"
          aria-live="polite"
        >
          <span className={`h-1.5 w-1.5 rounded-full ${
            connection === 'connected' ? 'bg-emerald-300' : connection === 'disconnected' ? 'bg-rose-300' : 'bg-slate-500'
          }`} />
          {connection === 'connected' ? 'Catalog connected' : connection === 'disconnected' ? 'Catalog unavailable' : 'Connecting'}
        </span>
      </div>

      <div className="mx-auto max-w-[1480px] space-y-16 px-5 py-12 sm:px-8 sm:py-16 xl:px-10">
        {!user && !authLoading && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-5 rounded-3xl border border-rose-300/15 bg-gradient-to-r from-rose-950/30 to-white/[0.025] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"
          >
            <div>
              <p className="eyebrow"><Sparkles size={13} /> YOUR NEXT FAVOURITE IS WAITING</p>
              <h2 className="mt-3 text-xl font-bold text-white sm:text-2xl">Make movie night yours</h2>
              <p className="mt-2 text-sm text-slate-400">
                Choose your tastes to unlock personal picks, a private watchlist, and more.
              </p>
            </div>
            <Link to="/register" className="button-primary shrink-0">
              Create account <ArrowRight size={15} />
            </Link>
          </motion.section>
        )}

        {error && (
          <ErrorMessage
            message={error}
            onRetry={() => {
              setLoading(true);
              setRefreshKey((key) => key + 1);
            }}
          />
        )}

        {user && <AuthenticatedHomeSections />}

        <section>
          <SectionHeading eyebrow="EXPLORE BY MOOD" title="Find your genre" to="/movies" action="All genres" />
          <div className="genre-chip-grid">
            {genres.map(({ genre, movieCount }) => (
              <Link
                key={genre}
                to={`/movies?genre=${encodeURIComponent(genre)}`}
                className="genre-chip"
              >
                <span className="block truncate font-semibold text-white">{genre}</span>
                <span className="mt-1 block text-[11px] text-slate-400">
                  {movieCount} {movieCount === 1 ? 'movie' : 'movies'}
                </span>
              </Link>
            ))}
            {!loading && genres.length === 0 && (
              <p className="col-span-full text-sm text-slate-500">No genre data is available.</p>
            )}
          </div>
        </section>

        <section>
          <SectionHeading eyebrow="THE AUDIENCE FAVORITES" title="Top rated" to="/movies?sort=rating_desc" action="Explore all" />
          {loading ? (
            <p role="status" className="text-sm text-slate-400">Loading the top of the list…</p>
          ) : (
            <MovieCarousel items={topMovies} />
          )}
        </section>

        <section>
          <SectionHeading eyebrow="FRESH FROM THE CATALOG" title="Recently released" to="/movies?sort=year_desc" action="See all" />
          {loading ? (
            <p role="status" className="text-sm text-slate-400">Finding recent releases…</p>
          ) : (
            <MovieCarousel items={newMovies} />
          )}
        </section>
      </div>
    </div>
  );
}

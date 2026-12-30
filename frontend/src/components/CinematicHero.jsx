import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowLeft, ArrowRight, Pause, Play, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import MovieInteractions from './MovieInteractions.jsx';
import MoviePoster from './MoviePoster.jsx';

const accents = {
  Action: '#ef4444',
  Adventure: '#f97316',
  Animation: '#f472b6',
  Comedy: '#f59e0b',
  Crime: '#a78bfa',
  Drama: '#60a5fa',
  Family: '#34d399',
  Fantasy: '#a78bfa',
  Horror: '#fb7185',
  Mystery: '#818cf8',
  Romance: '#f472b6',
  'Sci-Fi': '#22d3ee',
  Sports: '#4ade80',
  Thriller: '#f87171',
};

function getAccent(movie) {
  return accents[movie?.genres?.[0]] ?? '#e5093f';
}

export default function CinematicHero({
  movies = [],
  activeIndex = 0,
  onSelect = () => {},
  paused = false,
  onPausedChange = () => {},
  personalized = false,
}) {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    onSelect(0);
  }, [movies, onSelect]);

  useEffect(() => {
    if (paused || shouldReduceMotion || movies.length < 2) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      onSelect((activeIndex + 1) % movies.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [activeIndex, movies.length, onSelect, paused, shouldReduceMotion]);

  if (!movies?.length) {
    return (
      <section className="cinematic-hero cinematic-hero--empty">
        <div className="cinematic-hero__glow" aria-hidden="true" />
        <div className="relative z-10 mx-auto w-full max-w-[1400px] px-5 py-28 sm:px-8 lg:py-40 xl:px-12">
          <p className="eyebrow"><Sparkles size={14} /> MOVIE RECOMMENDATION SYSTEM</p>
          <h1 className="mt-5 max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-6xl">
            Find a story worth staying in for.
          </h1>
          <Link to="/movies" className="button-primary mt-8 inline-flex">
            Explore movies <ArrowDown size={16} />
          </Link>
        </div>
      </section>
    );
  }

  const selectedIndex = activeIndex % movies.length;
  const movie = movies[selectedIndex];
  const accent = getAccent(movie);

  function select(index) {
    onSelect((index + movies.length) % movies.length);
    onPausedChange(true);
  }

  return (
    <section
      className="cinematic-hero"
      style={{ '--hero-accent': accent }}
      onMouseEnter={() => onPausedChange(true)}
      onFocusCapture={() => onPausedChange(true)}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={movie.movieId}
          className="cinematic-hero__backdrop"
          initial={shouldReduceMotion ? false : { opacity: 0, scale: 1.035 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 1.1, ease: 'easeOut' }}
          aria-hidden="true"
        >
          {movie.backdropUrl && (
            <img
              src={movie.backdropUrl}
              alt=""
              loading="eager"
              fetchPriority="high"
              onError={(event) => {
                event.currentTarget.hidden = true;
              }}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
        </motion.div>
      </AnimatePresence>
      <div className="cinematic-hero__shade" aria-hidden="true" />

      <div className="relative z-10 mx-auto grid min-h-[620px] w-full max-w-[1400px] items-center gap-8 px-5 pb-10 pt-16 sm:px-8 md:min-h-[680px] md:grid-cols-[minmax(0,1.15fr)_minmax(250px,0.65fr)] md:pt-12 xl:min-h-[76vh] xl:px-12">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={movie.movieId}
            className="max-w-3xl"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.45 }}
          >
            <p className="eyebrow">
              <Sparkles size={14} />
              {personalized ? 'PICKED FOR YOU' : 'FEATURED FROM THE CATALOG'}
            </p>
            <h1 className="mt-5 max-w-3xl text-4xl font-black leading-[1.03] tracking-[-0.04em] text-white sm:text-6xl lg:text-7xl">
              {movie.title}
            </h1>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-slate-200">
              <span className="rounded-full border border-white/20 bg-black/35 px-3 py-1 font-semibold text-amber-200">
                ★ {Number(movie.rating).toFixed(1)}
              </span>
              <span>{movie.releaseYear}</span>
              {movie.duration && <span>{movie.duration} min</span>}
              {movie.language && <span>{movie.language}</span>}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {(movie.genres ?? []).map((genre) => (
                <Link
                  key={genre}
                  to={`/movies?genre=${encodeURIComponent(genre)}`}
                  className="rounded-full border border-white/20 bg-white/[0.07] px-3 py-1.5 text-xs font-medium text-slate-100 backdrop-blur transition hover:border-white/40 hover:bg-white/15"
                >
                  {genre}
                </Link>
              ))}
            </div>
            <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-200/85 sm:text-base">
              {movie.description || 'A standout story from your movie catalog.'}
            </p>
            {movie.matchScore !== undefined && (
              <div className="mt-4 max-w-xl">
                <p className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-xs font-semibold text-emerald-100">
                  {movie.matchScore}% preference match
                </p>
                {movie.reasons?.[0] && (
                  <p className="mt-2 text-xs leading-5 text-emerald-50/75">
                    Why this pick: {movie.reasons[0]}
                  </p>
                )}
              </div>
            )}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to={`/movies/${encodeURIComponent(movie.movieId)}`}
                className="button-primary"
              >
                View details <ArrowRight size={16} />
              </Link>
              <span className="text-xs font-medium uppercase tracking-[0.18em] text-slate-300/70">
                {selectedIndex + 1} <span className="text-white/30">/</span> {movies.length}
              </span>
            </div>
            <MovieInteractions movieId={movie.movieId} compact />
          </motion.div>
        </AnimatePresence>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={movie.movieId}
            className="relative mx-auto hidden w-full max-w-[300px] md:block lg:max-w-[350px]"
            initial={shouldReduceMotion ? false : { opacity: 0, x: 24, rotate: 2 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.5 }}
          >
            <div className="absolute -inset-8 rounded-[45%] bg-[var(--hero-accent)]/20 blur-3xl" />
            <div className="hero-poster relative aspect-[2/3] overflow-hidden rounded-[2rem] border border-white/15 bg-black/30 shadow-2xl shadow-black/50">
              <MoviePoster
                title={movie.title}
                posterUrl={movie.posterUrl}
                genres={movie.genres}
                releaseYear={movie.releaseYear}
                loading="eager"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/65">
                  Movie Recommendation System
                </p>
                <p className="mt-2 text-xl font-bold text-white">{movie.title}</p>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {movies.length > 1 && (
          <div className="absolute bottom-5 right-5 z-20 flex items-center gap-2 sm:right-8 xl:right-12">
            <button
              type="button"
              onClick={() => select(selectedIndex - 1)}
              aria-label="Previous featured movie"
              className="hero-control"
            >
              <ArrowLeft size={17} />
            </button>
            <button
              type="button"
              onClick={() => select(selectedIndex + 1)}
              aria-label="Next featured movie"
              className="hero-control"
            >
              <ArrowRight size={17} />
            </button>
            <button
              type="button"
              onClick={() => onPausedChange(!paused)}
              aria-label={paused ? 'Resume featured movie autoplay' : 'Pause featured movie autoplay'}
              aria-pressed={paused}
              className="hero-control ml-1"
            >
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
          </div>
        )}
      </div>

      {movies.length > 1 && (
        <div className="relative z-10 mx-auto flex max-w-[1400px] items-center gap-3 px-5 pb-6 sm:px-8 xl:px-12">
          <div className="flex flex-1 gap-2" role="group" aria-label="Featured movie slides">
            {movies.map((featured, index) => (
              <button
                key={featured.movieId}
                type="button"
                onClick={() => select(index)}
                aria-label={`Show ${featured.title}`}
                aria-current={selectedIndex === index ? 'true' : undefined}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25"
              >
                {selectedIndex === index && !paused && (
                  <motion.span
                    className="block h-full origin-left rounded-full bg-white"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 6, ease: 'linear' }}
                    key={`${featured.movieId}-${selectedIndex}`}
                  />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

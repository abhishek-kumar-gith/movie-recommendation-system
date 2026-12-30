import { CalendarDays, Star } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import MovieCardActions from './MovieCardActions.jsx';
import MoviePoster from './MoviePoster.jsx';

export default function MovieCard({ movie, recommendation }) {
  const shouldReduceMotion = useReducedMotion();
  const details = recommendation ?? movie;

  return (
    <motion.article
      layout
      whileHover={shouldReduceMotion ? undefined : { y: -4, scale: 1.015 }}
      transition={{ type: 'spring', stiffness: 340, damping: 28 }}
      className="movie-card group relative min-w-0"
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111318]">
        <Link
          to={`/movies/${encodeURIComponent(movie.movieId)}`}
          aria-label={`View details for ${movie.title}`}
          className="absolute inset-0"
        >
          <MoviePoster
            title={movie.title}
            posterUrl={movie.posterUrl}
            genres={movie.genres}
            releaseYear={movie.releaseYear}
            className="transition duration-700 group-hover:scale-[1.045]"
          />
        </Link>
        <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/65 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
          <Star size={13} className="fill-amber-300 text-amber-300" />
          {Number(movie.rating).toFixed(1)}
        </span>
        {details.matchScore !== undefined && (
          <span className="absolute left-2.5 top-2.5 rounded-full border border-emerald-200/20 bg-emerald-950/75 px-2.5 py-1 text-[10px] font-bold text-emerald-100 backdrop-blur">
            {details.matchScore}% match
          </span>
        )}
        <div className="card-action-overlay">
          <Link
            to={`/movies/${encodeURIComponent(movie.movieId)}`}
            className="card-action-button"
          >
            View details
          </Link>
          <MovieCardActions movie={movie} />
        </div>
      </div>
      <Link
        to={`/movies/${encodeURIComponent(movie.movieId)}`}
        className="block rounded-b-2xl px-1 pb-2 pt-3 outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
      >
        <h3 className="truncate text-sm font-bold text-white transition group-hover:text-rose-200 sm:text-base">
          {movie.title}
        </h3>
        <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400 sm:text-xs">
          <CalendarDays size={13} />
          <span>{movie.releaseYear}</span>
          {movie.language && (
            <>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="truncate">{movie.language}</span>
            </>
          )}
        </div>
        <div className="mt-2 flex min-h-5 flex-wrap gap-1.5">
          {(movie.genres ?? []).slice(0, 2).map((genre) => (
            <span
              key={genre}
              className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[9px] font-medium text-slate-300 sm:text-[10px]"
            >
              {genre}
            </span>
          ))}
        </div>
        {details.reasons?.length > 0 && (
          <p
            title={details.reasons.join(' ')}
            className="mt-2 line-clamp-2 text-[10px] leading-4 text-slate-400"
          >
            {details.reasons[0]}
          </p>
        )}
      </Link>
    </motion.article>
  );
}

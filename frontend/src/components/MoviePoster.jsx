import { useEffect, useState } from 'react';
import { Clapperboard, Sparkles } from 'lucide-react';
import { withTmdbImageSize } from '../utils/tmdbImages.js';

const posterAccents = {
  Action: 'from-rose-950 via-slate-950 to-orange-950',
  Adventure: 'from-amber-950 via-slate-950 to-emerald-950',
  Animation: 'from-fuchsia-950 via-slate-950 to-indigo-950',
  Comedy: 'from-yellow-950 via-slate-950 to-rose-950',
  Crime: 'from-violet-950 via-slate-950 to-slate-900',
  Drama: 'from-blue-950 via-slate-950 to-slate-900',
  Family: 'from-emerald-950 via-slate-950 to-cyan-950',
  Fantasy: 'from-indigo-950 via-slate-950 to-fuchsia-950',
  Horror: 'from-red-950 via-slate-950 to-black',
  Mystery: 'from-indigo-950 via-slate-950 to-slate-900',
  Romance: 'from-pink-950 via-slate-950 to-rose-950',
  'Sci-Fi': 'from-cyan-950 via-slate-950 to-indigo-950',
  Sports: 'from-lime-950 via-slate-950 to-emerald-950',
  Thriller: 'from-orange-950 via-slate-950 to-red-950',
};

export default function MoviePoster({
  title,
  posterUrl,
  genres = [],
  releaseYear,
  className = '',
  imageSize = 'w500',
  loading = 'lazy',
}) {
  const [failed, setFailed] = useState(false);
  const resolvedPosterUrl = withTmdbImageSize(posterUrl, imageSize);

  useEffect(() => {
    setFailed(false);
  }, [resolvedPosterUrl]);

  if (resolvedPosterUrl && !failed) {
    return (
      <img
        src={resolvedPosterUrl}
        alt={`${title} poster`}
        loading={loading}
        fetchPriority={loading === 'eager' ? 'high' : undefined}
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={`Poster unavailable for ${title}`}
      className={`movie-artwork flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br ${posterAccents[genres[0]] ?? 'from-rose-950 via-slate-950 to-slate-900'} px-4 text-slate-500 ${className}`}
    >
      <span className="movie-artwork__orb" aria-hidden="true" />
      <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-black/20 text-rose-200/90 shadow-xl backdrop-blur">
        <Clapperboard aria-hidden="true" size={27} />
      </span>
      <span className="relative max-w-[90%] text-center">
        <span className="block text-[9px] font-bold uppercase tracking-[0.22em] text-white/45">
          Movie Recommendation System
        </span>
        <span className="mt-2 block text-sm font-bold tracking-wide text-white/90">
          {title}
        </span>
        {releaseYear && (
          <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-white/55">
            <Sparkles size={10} /> {releaseYear}
          </span>
        )}
      </span>
    </div>
  );
}

import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, LoaderCircle, Search, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { getMovies } from '../services/api.js';
import MoviePoster from './MoviePoster.jsx';

export default function AnimatedSearchBar({
  value,
  onChange,
  onSubmit,
  placeholder = 'Search movie titles',
  compact = false,
}) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const instanceId = useId().replace(/:/g, '');
  const shouldReduceMotion = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [error, setError] = useState('');
  const trimmedValue = value.trim();

  useEffect(() => {
    if (!trimmedValue) {
      setSuggestions([]);
      setLoading(false);
      setError('');
      return undefined;
    }

    const controller = new AbortController();
    setSuggestions([]);
    setLoading(true);
    setError('');
    const timer = window.setTimeout(() => {
      getMovies({ search: trimmedValue, limit: 5 }, controller.signal)
        .then(({ movies }) => {
          if (!controller.signal.aborted) {
            setSuggestions(movies);
            setActiveIndex(-1);
          }
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) {
            setSuggestions([]);
            setError(requestError.message);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 240);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedValue]);

  function chooseMovie(movie) {
    setFocused(false);
    onChange(movie.title);
    navigate(`/movies/${encodeURIComponent(movie.movieId)}`);
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      setFocused(false);
      setActiveIndex(-1);
      inputRef.current?.blur();
    } else if (event.key === 'ArrowDown' && suggestions.length) {
      event.preventDefault();
      setFocused(true);
      setActiveIndex((index) => (index + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp' && suggestions.length) {
      event.preventDefault();
      setFocused(true);
      setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      chooseMovie(suggestions[activeIndex]);
    }
  }

  const showResults = focused && trimmedValue.length > 0;

  return (
    <motion.div
      className={`search-shell relative ${compact ? 'search-shell--compact' : ''}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          window.setTimeout(() => setFocused(false), 120);
        }
      }}
    >
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setFocused(false);
          onSubmit?.();
        }}
        className="search-control"
      >
        <span className="search-control__icon" aria-hidden="true">
          <Search
            size={compact ? 17 : 18}
            className={`transition ${focused ? 'text-rose-300' : 'text-slate-500'}`}
          />
        </span>
        <input
          ref={inputRef}
          type="search"
          aria-label="Search movie titles"
          aria-autocomplete="list"
          aria-expanded={showResults}
          aria-controls={showResults ? `movie-search-suggestions-${instanceId}` : undefined}
          aria-activedescendant={activeIndex >= 0 ? `movie-suggestion-${instanceId}-${activeIndex}` : undefined}
          value={value}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKeyDown}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          maxLength={100}
          className="search-control__input"
        />
        {loading && <LoaderCircle aria-label="Loading search suggestions" size={16} className="animate-spin text-rose-300" />}
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onChange('');
              inputRef.current?.focus();
            }}
            className="search-control__clear"
          >
            <X size={15} />
          </button>
        )}
        {onSubmit && (
          <button type="submit" className="sr-only">Search</button>
        )}
      </form>

      <AnimatePresence>
        {showResults && (
          <motion.div
            id={`movie-search-suggestions-${instanceId}`}
            role="listbox"
            initial={shouldReduceMotion ? false : { opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
            className="search-suggestions"
          >
            {error ? (
              <p role="status" className="px-4 py-3 text-xs text-rose-200">{error}</p>
            ) : loading ? (
              <p role="status" className="px-4 py-3 text-xs text-slate-400">Searching the catalog…</p>
            ) : suggestions.length ? (
              suggestions.map((movie, index) => (
                <button
                  type="button"
                  id={`movie-suggestion-${instanceId}-${index}`}
                  role="option"
                  aria-selected={activeIndex === index}
                  key={movie.movieId}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => chooseMovie(movie)}
                  className={`flex w-full items-center gap-3 px-3 py-2 text-left transition ${
                    activeIndex === index ? 'bg-white/10' : 'hover:bg-white/[0.06]'
                  }`}
                >
                  <span className="aspect-[2/3] w-10 shrink-0 overflow-hidden rounded-md bg-[#191b21]">
                    <MoviePoster
                      title={movie.title}
                      posterUrl={movie.posterUrl}
                      genres={movie.genres}
                      releaseYear={movie.releaseYear}
                      imageSize="w342"
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-white">{movie.title}</span>
                    <span className="mt-1 block truncate text-[11px] text-slate-400">
                      {movie.releaseYear} · {(movie.genres ?? []).slice(0, 2).join(', ')}
                    </span>
                  </span>
                  <ArrowRight size={14} className="text-slate-500" />
                </button>
              ))
            ) : (
              <p className="px-4 py-3 text-xs text-slate-400">No matching movies. Try another title.</p>
            )}
            {suggestions.length > 0 && (
              <Link
                to={`/movies?search=${encodeURIComponent(trimmedValue)}`}
                onClick={() => setFocused(false)}
                className="block border-t border-white/[0.07] px-4 py-3 text-xs font-semibold text-rose-200 transition hover:bg-white/[0.04]"
              >
                View all search results
              </Link>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

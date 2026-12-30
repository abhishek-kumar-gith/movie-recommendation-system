import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import EmptyState from '../components/EmptyState.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import FilterPanel from '../components/FilterPanel.jsx';
import LoadingSkeleton from '../components/LoadingSkeleton.jsx';
import MovieGrid from '../components/MovieGrid.jsx';
import Pagination from '../components/Pagination.jsx';
import SearchBar from '../components/SearchBar.jsx';
import { getFilterOptions, getMovies } from '../services/api.js';
import { toMovieApiParams, updateMovieQuery } from '../utils/movieQuery.js';

export default function ExploreMovies() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryString = searchParams.toString();
  const urlSearch = searchParams.get('search') ?? '';
  const apiParams = useMemo(
    () => toMovieApiParams(new URLSearchParams(queryString)),
    [queryString],
  );
  const [searchInput, setSearchInput] = useState(urlSearch);
  const [movies, setMovies] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [options, setOptions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [optionsError, setOptionsError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    if (searchInput.trim() === urlSearch) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setSearchParams(
        (current) => updateMovieQuery(current, 'search', searchInput),
        { replace: true },
      );
    }, 350);

    return () => window.clearTimeout(timeoutId);
  }, [searchInput, urlSearch, setSearchParams]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getMovies(apiParams, controller.signal)
      .then(({ movies: results, pagination: pageInfo }) => {
        setMovies(results);
        setPagination(pageInfo);
        setError('');
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setMovies([]);
          setPagination(null);
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [apiParams, retryKey]);

  useEffect(() => {
    const controller = new AbortController();
    getFilterOptions(controller.signal)
      .then(setOptions)
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setOptionsError(requestError.message);
        }
      });
    return () => controller.abort();
  }, []);

  const changeQuery = useCallback(
    (key, value) => {
      setSearchParams((current) => updateMovieQuery(current, key, value));
    },
    [setSearchParams],
  );

  const filters = Object.fromEntries(
    ['genre', 'genreMatch', 'minRating', 'maxRating', 'year', 'minYear', 'maxYear', 'language', 'sort']
      .map((key) => [key, searchParams.get(key) ?? '']),
  );
  const activeCount = [
    'genre',
    'minRating',
    'maxRating',
    'year',
    'minYear',
    'maxYear',
    'language',
  ].filter((key) => searchParams.has(key)).length;

  function clearAll() {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  }

  const activeFilters = [];
  if (urlSearch) {
    activeFilters.push({
      label: `Search: ${urlSearch}`,
      onRemove: () => changeQuery('search', ''),
    });
  }
  for (const genre of (filters.genre || '').split(',').filter(Boolean)) {
    activeFilters.push({
      label: genre,
      onRemove: () => changeQuery('genre', filters.genre.split(',').filter((item) => item !== genre)),
    });
  }
  for (const [key, label] of [
    ['minRating', 'Rating from'],
    ['maxRating', 'Rating up to'],
    ['year', 'Year'],
    ['minYear', 'From year'],
    ['maxYear', 'Through year'],
    ['language', 'Language'],
  ]) {
    if (filters[key]) {
      activeFilters.push({
        label: `${label}: ${filters[key]}`,
        onRemove: () => changeQuery(key, ''),
      });
    }
  }

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-10 sm:px-8 sm:py-14 xl:px-12">
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"
      >
        <ArrowLeft size={14} />
        Home
      </Link>
      <div className="mb-8 flex flex-col gap-3 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#ff766b]">
            THE MOVIE CATALOG
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Explore movies
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Search stories and fine-tune your next watch.
          </p>
        </div>
        {!loading && pagination && (
          <p className="text-sm text-slate-400" aria-live="polite">
            <span className="font-semibold text-white">{pagination.totalMovies}</span>{' '}
            {pagination.totalMovies === 1 ? 'movie' : 'movies'} found
          </p>
        )}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[250px_minmax(0,1fr)] xl:gap-8">
        <FilterPanel
          options={options}
          filters={filters}
          onChange={changeQuery}
          onClear={clearAll}
          activeCount={activeCount}
        />

        <section className="min-w-0">
          <SearchBar
            value={searchInput}
            onChange={setSearchInput}
            onSubmit={() => changeQuery('search', searchInput)}
          />
          {optionsError && (
            <div className="mt-4">
              <ErrorMessage message={optionsError} />
            </div>
          )}

          {activeFilters.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2" aria-label="Active filters">
              {activeFilters.map(({ label, onRemove }) => (
                <button
                  key={label}
                  type="button"
                  onClick={onRemove}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300 hover:border-[#f04438]/40 hover:text-white"
                >
                  {label}
                  <X size={13} />
                </button>
              ))}
              <button
                type="button"
                onClick={clearAll}
                className="px-2 py-1.5 text-xs font-medium text-[#ff9188] hover:text-white"
              >
                Clear all
              </button>
            </div>
          )}

          <div className="mt-6">
            {error ? (
              <ErrorMessage
                message={error}
                onRetry={() => setRetryKey((key) => key + 1)}
              />
            ) : loading ? (
              <LoadingSkeleton count={8} />
            ) : movies.length ? (
              <>
                <MovieGrid movies={movies} />
                <Pagination
                  pagination={pagination}
                  onPageChange={(page) => changeQuery('page', String(page))}
                />
              </>
            ) : (
              <EmptyState
                title="No movies match those choices"
                message="Try a different title or remove one or more filters to broaden your search."
                action="Clear search and filters"
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';

function FilterSection({ title, children }) {
  return (
    <section className="border-t border-white/[0.07] py-5 first:border-0 first:pt-0">
      <h3 className="mb-3 text-sm font-semibold text-slate-200">{title}</h3>
      {children}
    </section>
  );
}

function NumberRange({
  label,
  lowerBound,
  upperBound,
  minValue,
  maxValue,
  onMinChange,
  onMaxChange,
  step = 1,
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="sr-only" htmlFor={`${label}-minimum`}>Minimum {label}</label>
      <input
        id={`${label}-minimum`}
        type="number"
        min={lowerBound}
        max={upperBound}
        step={step}
        value={minValue === null ? '' : minValue}
        onChange={(event) => onMinChange(event.target.value)}
        placeholder="Min"
        className="w-full rounded-lg border border-white/10 bg-[#0e0f13] px-3 py-2 text-sm text-white outline-none placeholder:text-slate-600 focus:border-[#f04438]/60"
      />
      <label className="sr-only" htmlFor={`${label}-maximum`}>Maximum {label}</label>
      <input
        id={`${label}-maximum`}
        type="number"
        min={lowerBound}
        max={upperBound}
        step={step}
        value={maxValue === null ? '' : maxValue}
        onChange={(event) => onMaxChange(event.target.value)}
        placeholder="Max"
        className="w-full rounded-lg border border-white/10 bg-[#0e0f13] px-3 py-2 text-sm text-white outline-none placeholder:text-slate-600 focus:border-[#f04438]/60"
      />
    </div>
  );
}

export default function FilterPanel({ options, filters, onChange, onClear, activeCount }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const selectedGenres = filters.genre ? filters.genre.split(',') : [];

  function toggleGenre(genre) {
    const nextGenres = selectedGenres.includes(genre)
      ? selectedGenres.filter((selected) => selected !== genre)
      : [...selectedGenres, genre];
    onChange('genre', nextGenres);
  }

  return (
    <aside className="min-w-0">
      <button
        type="button"
        onClick={() => setMobileOpen((open) => !open)}
        aria-expanded={mobileOpen}
        className="mb-3 flex w-full items-center justify-between rounded-xl border border-white/10 bg-[#111216] px-4 py-3 text-sm font-semibold text-white lg:hidden"
      >
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal size={16} />
          Filters
          {activeCount > 0 && (
            <span className="rounded-full bg-[#f04438] px-2 py-0.5 text-[10px]">{activeCount}</span>
          )}
        </span>
        <ChevronDown
          size={17}
          className={`transition ${mobileOpen ? 'rotate-180' : ''}`}
        />
      </button>

      <div
        className={`rounded-2xl border border-white/[0.07] bg-[#111216] p-5 ${
          mobileOpen ? 'block' : 'hidden lg:block'
        }`}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Filters</h2>
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-white"
          >
            <X size={13} />
            Clear all
          </button>
        </div>

        <FilterSection title="Genres">
          <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
            {(options?.genres ?? []).map((genre) => (
              <label
                key={genre}
                className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-400 hover:text-white"
              >
                <input
                  type="checkbox"
                  checked={selectedGenres.includes(genre)}
                  onChange={() => toggleGenre(genre)}
                  className="h-4 w-4 accent-[#f04438]"
                />
                {genre}
              </label>
            ))}
            {!options?.genres?.length && (
              <p className="text-xs text-slate-500">No genre options available.</p>
            )}
          </div>
          {selectedGenres.length > 1 && (
            <div className="mt-4 flex gap-2">
              {['any', 'all'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={(filters.genreMatch || 'any') === mode}
                  onClick={() => onChange('genreMatch', mode)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize ${
                    (filters.genreMatch || 'any') === mode
                      ? 'bg-white/10 text-white'
                      : 'text-slate-500 hover:text-white'
                  }`}
                >
                  {mode === 'any' ? 'Any genre' : 'All genres'}
                </button>
              ))}
            </div>
          )}
        </FilterSection>

        <FilterSection title="Rating">
          <NumberRange
            label="rating"
            lowerBound={0}
            upperBound={10}
            step={0.1}
            minValue={filters.minRating ?? null}
            maxValue={filters.maxRating ?? null}
            onMinChange={(value) => onChange('minRating', value)}
            onMaxChange={(value) => onChange('maxRating', value)}
          />
          <p className="mt-2 text-[11px] text-slate-600">
            Available: {options?.rating?.min ?? '—'} to {options?.rating?.max ?? '—'}
          </p>
        </FilterSection>

        <FilterSection title="Release year">
          <label htmlFor="exact-release-year" className="mb-2 block text-xs text-slate-500">
            Exact year
          </label>
          <input
            id="exact-release-year"
            type="number"
            min={options?.releaseYear?.min ?? 1888}
            max={options?.releaseYear?.max ?? new Date().getFullYear()}
            value={filters.year ?? ''}
            onChange={(event) => onChange('year', event.target.value)}
            placeholder="Any year"
            className="mb-3 w-full rounded-lg border border-white/10 bg-[#0e0f13] px-3 py-2 text-sm text-white outline-none placeholder:text-slate-600 focus:border-[#f04438]/60"
          />
          <NumberRange
            label="release-year"
            lowerBound={options?.releaseYear?.min ?? 1888}
            upperBound={options?.releaseYear?.max ?? new Date().getFullYear()}
            minValue={filters.minYear ?? null}
            maxValue={filters.maxYear ?? null}
            onMinChange={(value) => onChange('minYear', value)}
            onMaxChange={(value) => onChange('maxYear', value)}
          />
        </FilterSection>

        <FilterSection title="Language">
          <select
            value={filters.language ?? ''}
            onChange={(event) => onChange('language', event.target.value)}
            aria-label="Filter by language"
            className="w-full rounded-lg border border-white/10 bg-[#0e0f13] px-3 py-2.5 text-sm text-white outline-none focus:border-[#f04438]/60"
          >
            <option value="">All languages</option>
            {(options?.languages ?? []).map((language) => (
              <option key={language} value={language}>{language}</option>
            ))}
          </select>
        </FilterSection>

        <FilterSection title="Sort by">
          <select
            value={filters.sort || 'title_asc'}
            onChange={(event) => onChange('sort', event.target.value)}
            aria-label="Sort movies"
            className="w-full rounded-lg border border-white/10 bg-[#0e0f13] px-3 py-2.5 text-sm text-white outline-none focus:border-[#f04438]/60"
          >
            <option value="title_asc">Title: A to Z</option>
            <option value="title_desc">Title: Z to A</option>
            <option value="rating_desc">Highest rated</option>
            <option value="rating_asc">Lowest rated</option>
            <option value="year_desc">Newest first</option>
            <option value="year_asc">Oldest first</option>
          </select>
        </FilterSection>
      </div>
    </aside>
  );
}

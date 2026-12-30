import { useEffect, useState } from 'react';
import { getFilterOptions } from '../services/api.js';

function toggleSelection(current, value) {
  return current.includes(value)
    ? current.filter((item) => item !== value)
    : [...current, value];
}

function ChoiceGroup({ title, values, selected, onChange }) {
  return (
    <fieldset className="mt-8">
      <legend className="text-sm font-semibold text-white">{title}</legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {values.map((value) => {
          const active = selected.includes(value);
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(toggleSelection(selected, value))}
              className={`rounded-full border px-4 py-2 text-sm transition ${
                active
                  ? 'border-[#f04438] bg-[#f04438]/15 text-white'
                  : 'border-white/10 text-slate-400 hover:border-white/25 hover:text-white'
              }`}
            >
              {value}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function PreferenceForm({ initialPreferences, onSave, submitLabel }) {
  const [options, setOptions] = useState(null);
  const [preferences, setPreferences] = useState({
    favoriteGenres: initialPreferences?.favoriteGenres ?? [],
    preferredLanguages: initialPreferences?.preferredLanguages ?? [],
    minimumRating: initialPreferences?.minimumRating ?? 0,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getFilterOptions(controller.signal)
      .then(setOptions)
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSave({
        ...preferences,
        minimumRating: Number(preferences.minimumRating),
      });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="mt-8 text-sm text-slate-400" role="status">Loading available preferences…</p>;
  }

  return (
    <form onSubmit={submit} className="rounded-3xl border border-white/10 bg-[#111216] p-6 sm:p-8">
      <ChoiceGroup
        title="Favourite genres"
        values={options?.genres ?? []}
        selected={preferences.favoriteGenres}
        onChange={(favoriteGenres) =>
          setPreferences((current) => ({ ...current, favoriteGenres }))
        }
      />
      <ChoiceGroup
        title="Preferred languages"
        values={options?.languages ?? []}
        selected={preferences.preferredLanguages}
        onChange={(preferredLanguages) =>
          setPreferences((current) => ({ ...current, preferredLanguages }))
        }
      />
      <label className="mt-8 block text-sm font-semibold text-white" htmlFor="minimum-rating">
        Minimum movie rating
        <span className="mt-1 block text-xs font-normal text-slate-500">
          Recommendations below this rating will be excluded.
        </span>
        <div className="mt-4 flex items-center gap-4">
          <input
            id="minimum-rating"
            type="range"
            min="0"
            max="10"
            step="0.5"
            value={preferences.minimumRating}
            onChange={(event) =>
              setPreferences((current) => ({
                ...current,
                minimumRating: Number(event.target.value),
              }))
            }
            className="w-full accent-[#f04438]"
          />
          <output className="w-12 rounded-lg border border-white/10 px-2 py-1 text-center text-sm text-white">
            {Number(preferences.minimumRating).toFixed(1)}
          </output>
        </div>
      </label>
      {error && (
        <p className="mt-5 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-sm text-rose-300" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={saving}
        className="mt-8 rounded-full bg-[#f04438] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#ff594d] disabled:opacity-60"
      >
        {saving ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}

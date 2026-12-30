import { normalizeGenreName, normalizeLanguageName } from './datasetUtils.js';
import { HttpError } from './httpError.js';

function normalizeSelection(value, fieldName, normalize, availableValues, maximum) {
  if (!Array.isArray(value) || value.length > maximum) {
    throw new HttpError(400, `${fieldName} must be an array with at most ${maximum} values.`);
  }

  const availableByKey = new Map(
    availableValues.map((item) => [item.toLowerCase(), item]),
  );
  const selected = [];
  const seen = new Set();
  for (const item of value) {
    if (typeof item !== 'string') {
      throw new HttpError(400, `${fieldName} values must be strings.`);
    }
    const normalized = normalize(item);
    const canonical = normalized
      ? availableByKey.get(normalized.toLowerCase())
      : undefined;
    if (!canonical) {
      throw new HttpError(400, `${fieldName} contains an unavailable value.`);
    }
    const key = canonical.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      selected.push(canonical);
    }
  }
  return selected;
}

export function validatePreferences(input, options) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Preferences must be a JSON object.');
  }
  const allowedFields = new Set([
    'favoriteGenres',
    'preferredLanguages',
    'minimumRating',
  ]);
  if (Object.keys(input).some((key) => !allowedFields.has(key))) {
    throw new HttpError(400, 'Preferences contain an unsupported field.');
  }

  const favoriteGenres = normalizeSelection(
    input.favoriteGenres ?? [],
    'favoriteGenres',
    normalizeGenreName,
    options.genres,
    16,
  );
  const preferredLanguages = normalizeSelection(
    input.preferredLanguages ?? [],
    'preferredLanguages',
    normalizeLanguageName,
    options.languages,
    12,
  );
  const minimumRating = input.minimumRating ?? 0;
  if (
    typeof minimumRating !== 'number' ||
    !Number.isFinite(minimumRating) ||
    minimumRating < 0 ||
    minimumRating > 10
  ) {
    throw new HttpError(400, 'minimumRating must be a number between 0 and 10.');
  }

  return { favoriteGenres, preferredLanguages, minimumRating };
}

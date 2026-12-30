const supportedParameters = new Set([
  'search',
  'page',
  'limit',
  'genre',
  'genreMatch',
  'minRating',
  'maxRating',
  'year',
  'minYear',
  'maxYear',
  'language',
  'sort',
]);

export function toMovieApiParams(searchParams) {
  const params = {};
  for (const [key, value] of searchParams.entries()) {
    if (supportedParameters.has(key) && value.trim()) {
      params[key] = value.trim();
    }
  }
  return params;
}

export function updateMovieQuery(currentParams, key, value) {
  const nextParams = new URLSearchParams(currentParams);
  const nextValue = Array.isArray(value) ? value.join(',') : String(value ?? '').trim();

  if (nextValue) {
    nextParams.set(key, nextValue);
  } else {
    nextParams.delete(key);
  }

  if (key !== 'page') {
    nextParams.delete('page');
  }
  if (key === 'genre' && !nextValue) {
    nextParams.delete('genreMatch');
  }

  return nextParams;
}

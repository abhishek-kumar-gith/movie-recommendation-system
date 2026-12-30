export const SUPPORTED_GENRES = Object.freeze([
  'Action',
  'Comedy',
  'Drama',
  'Romance',
  'Horror',
  'Thriller',
  'Sci-Fi',
  'Adventure',
  'Animation',
  'Crime',
  'Mystery',
  'Fantasy',
  'Family',
  'Sports',
  'Music',
  'War',
]);

const genreByKey = new Map(
  SUPPORTED_GENRES.map((genre) => [normalizeGenreKey(genre), genre]),
);
const languageByKey = new Map([
  ['english', 'English'],
  ['hindi', 'Hindi'],
  ['kannada', 'Kannada'],
  ['malayalam', 'Malayalam'],
  ['tamil', 'Tamil'],
  ['telugu', 'Telugu'],
]);

genreByKey.set('science fiction', 'Sci-Fi');

function normalizeGenreKey(value) {
  return trimString(value)
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function genreTokens(value) {
  if (Array.isArray(value)) {
    return value.map(trimString);
  }

  return typeof value === 'string' ? value.split('|').map(trimString) : [];
}

export function trimString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function normalizeMovieId(value) {
  return trimString(value).toUpperCase();
}

export function normalizeGenreName(value) {
  const key = normalizeGenreKey(value);
  return key ? genreByKey.get(key) ?? null : null;
}

export function normalizeLanguageName(value) {
  const trimmed = trimString(value);
  if (!trimmed) {
    return '';
  }

  const key = trimmed.replace(/\s+/g, ' ').toLowerCase();

  return (
    languageByKey.get(key) ??
    key.replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
  );
}

export function removeDuplicateGenres(genres) {
  const result = [];
  const seen = new Set();

  for (const value of Array.isArray(genres) ? genres : []) {
    const trimmed = trimString(value);
    if (!trimmed) {
      continue;
    }

    const genre = normalizeGenreName(trimmed) ?? trimmed;
    const key = genre.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(genre);
    }
  }

  return result;
}

export function parseGenres(value) {
  return removeDuplicateGenres(
    genreTokens(value)
      .map(normalizeGenreName)
      .filter((genre) => genre !== null),
  );
}

export function parseNumericField(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  const trimmed = trimString(value);
  if (!trimmed || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(trimmed)) {
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function normalizeMovieRecord(record) {
  const genres = genreTokens(record?.genres).map(
    (genre) => normalizeGenreName(genre) ?? trimString(genre),
  );

  return {
    movieId: normalizeMovieId(record?.movieId),
    title: trimString(record?.title),
    genres: removeDuplicateGenres(genres),
    rating: parseNumericField(record?.rating),
    releaseYear: parseNumericField(record?.releaseYear),
    description: trimString(record?.description) || null,
    posterUrl: trimString(record?.posterUrl) || null,
    language: normalizeLanguageName(record?.language),
    duration: parseNumericField(record?.duration),
  };
}

export function validateMovieRecord(movie, { currentYear = new Date().getFullYear() } = {}) {
  const errors = [];

  if (typeof movie?.movieId !== 'string' || !movie.movieId.trim()) {
    errors.push('movieId must be a non-empty string');
  }
  if (typeof movie?.title !== 'string' || !movie.title.trim()) {
    errors.push('title must be a non-empty string');
  }
  if (
    !Array.isArray(movie?.genres) ||
    movie.genres.length === 0 ||
    movie.genres.some(
      (genre) => typeof genre !== 'string' || !genreByKey.has(normalizeGenreKey(genre)),
    )
  ) {
    errors.push('genres must contain at least one valid genre');
  }
  if (
    typeof movie?.rating !== 'number' ||
    !Number.isFinite(movie.rating) ||
    movie.rating < 0 ||
    movie.rating > 10
  ) {
    errors.push('rating must be a finite number between 0 and 10');
  }
  if (
    typeof movie?.releaseYear !== 'number' ||
    !Number.isInteger(movie.releaseYear) ||
    movie.releaseYear < 1888 ||
    movie.releaseYear > currentYear
  ) {
    errors.push(`releaseYear must be an integer between 1888 and ${currentYear}`);
  }
  if (typeof movie?.language !== 'string' || !movie.language.trim()) {
    errors.push('language must be a non-empty string');
  }
  if (
    typeof movie?.duration !== 'number' ||
    !Number.isInteger(movie.duration) ||
    movie.duration <= 0
  ) {
    errors.push('duration must be a positive integer number of minutes');
  }
  if (movie?.description != null && typeof movie.description !== 'string') {
    errors.push('description must be a string or null');
  }
  if (movie?.posterUrl != null && typeof movie.posterUrl !== 'string') {
    errors.push('posterUrl must be a string or null');
  }

  return errors;
}

export function generateDuplicateDetectionKeys(movie) {
  const title = trimString(movie?.title).toLowerCase();
  const releaseYear = parseNumericField(movie?.releaseYear);

  return {
    movieId: normalizeMovieId(movie?.movieId) || null,
    titleReleaseYear:
      title && releaseYear !== null
        ? JSON.stringify([title, releaseYear])
        : null,
  };
}

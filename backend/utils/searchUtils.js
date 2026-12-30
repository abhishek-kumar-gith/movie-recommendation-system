import { normalizeGenreName, normalizeLanguageName } from './datasetUtils.js';

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 12;
export const MAX_LIMIT = 100;
export const MAX_SEARCH_LENGTH = 100;
export const MOVIE_SORTS = Object.freeze([
  'rating_desc',
  'rating_asc',
  'year_desc',
  'year_asc',
  'title_asc',
  'title_desc',
]);

const allowedQueryParameters = new Set([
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

function createQueryError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function parsePositiveInteger(value, name, defaultValue) {
  if (value === undefined) {
    return defaultValue;
  }

  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw createQueryError(`${name} must be a positive integer.`);
  }

  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1) {
    throw createQueryError(`${name} must be a positive integer.`);
  }

  return number;
}

function parseOptionalNumber(value, name, minimum, maximum, integerOnly = false) {
  if (value === undefined) {
    return undefined;
  }

  if (
    typeof value !== 'string' ||
    !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)
  ) {
    throw createQueryError(`${name} must be a valid number.`);
  }

  const number = Number(value);
  if (
    !Number.isFinite(number) ||
    number < minimum ||
    number > maximum ||
    (integerOnly && !Number.isInteger(number))
  ) {
    throw createQueryError(`${name} is outside the valid range.`);
  }

  return number;
}

function parseOptionalLabel(value, name, maximumLength, normalize) {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw createQueryError(`${name} must be a single string value.`);
  }

  const label = value.trim().replace(/\s+/g, ' ');
  if (!label || label.length > maximumLength) {
    throw createQueryError(
      `${name} must contain between 1 and ${maximumLength} characters.`,
    );
  }

  return normalize(label) || label;
}

function parseGenres(value) {
  if (value === undefined) {
    return [];
  }
  if (typeof value !== 'string') {
    throw createQueryError('genre must be a single string value.');
  }

  const labels = value.split(',').map((genre) => genre.trim());
  if (
    value.length > 200 ||
    labels.some((genre) => !genre || genre.length > 50)
  ) {
    throw createQueryError('genre must contain comma-separated non-empty labels.');
  }

  const uniqueGenres = new Map();
  for (const label of labels) {
    const normalized = normalizeGenreName(label) ?? label.replace(/\s+/g, ' ');
    uniqueGenres.set(normalized.toLowerCase(), normalized);
  }
  return [...uniqueGenres.values()];
}

export function parseMovieListQuery(query) {
  for (const name of Object.keys(query)) {
    if (!allowedQueryParameters.has(name)) {
      throw createQueryError(`Unsupported query parameter: ${name}.`);
    }
  }

  const searchValue = query.search;
  if (searchValue !== undefined && typeof searchValue !== 'string') {
    throw createQueryError('search must be a single string value.');
  }

  const search = (searchValue ?? '').trim();
  if (search.length > MAX_SEARCH_LENGTH) {
    throw createQueryError(
      `search must be ${MAX_SEARCH_LENGTH} characters or fewer.`,
    );
  }

  const page = parsePositiveInteger(query.page, 'page', DEFAULT_PAGE);
  const limit = parsePositiveInteger(query.limit, 'limit', DEFAULT_LIMIT);
  if (limit > MAX_LIMIT) {
    throw createQueryError(`limit must not exceed ${MAX_LIMIT}.`);
  }
  if (!Number.isSafeInteger((page - 1) * limit)) {
    throw createQueryError('page and limit produce an invalid offset.');
  }

  const minRating = parseOptionalNumber(query.minRating, 'minRating', 0, 10);
  const maxRating = parseOptionalNumber(query.maxRating, 'maxRating', 0, 10);
  if (minRating !== undefined && maxRating !== undefined && minRating > maxRating) {
    throw createQueryError('minRating must not exceed maxRating.');
  }

  const currentYear = new Date().getFullYear();
  const year = parseOptionalNumber(query.year, 'year', 1888, currentYear, true);
  const minYear = parseOptionalNumber(
    query.minYear,
    'minYear',
    1888,
    currentYear,
    true,
  );
  const maxYear = parseOptionalNumber(
    query.maxYear,
    'maxYear',
    1888,
    currentYear,
    true,
  );
  if (minYear !== undefined && maxYear !== undefined && minYear > maxYear) {
    throw createQueryError('minYear must not exceed maxYear.');
  }

  let genreMatch = query.genreMatch ?? 'any';
  if (typeof genreMatch !== 'string') {
    throw createQueryError('genreMatch must be either any or all.');
  }
  genreMatch = genreMatch.trim().toLowerCase();
  if (!['any', 'all'].includes(genreMatch)) {
    throw createQueryError('genreMatch must be either any or all.');
  }

  let sort = query.sort ?? 'title_asc';
  if (typeof sort !== 'string') {
    throw createQueryError(`sort must be one of: ${MOVIE_SORTS.join(', ')}.`);
  }
  sort = sort.trim();
  if (!MOVIE_SORTS.includes(sort)) {
    throw createQueryError(`sort must be one of: ${MOVIE_SORTS.join(', ')}.`);
  }

  return {
    search,
    page,
    limit,
    genres: parseGenres(query.genre),
    genreMatch,
    minRating,
    maxRating,
    year,
    minYear,
    maxYear,
    language: parseOptionalLabel(
      query.language,
      'language',
      50,
      normalizeLanguageName,
    ),
    sort,
  };
}

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildTitleSearchFilter(search) {
  if (!search) {
    return {};
  }

  return {
    title: {
      $regex: escapeRegex(search),
      $options: 'i',
    },
  };
}

export function buildMovieFilter(query) {
  const filters = [];
  const titleFilter = buildTitleSearchFilter(query.search);
  if (Object.keys(titleFilter).length) {
    filters.push(titleFilter);
  }
  if (query.genres.length) {
    filters.push({
      genres:
        query.genreMatch === 'all'
          ? { $all: query.genres }
          : { $in: query.genres },
    });
  }

  const rating = {};
  if (query.minRating !== undefined) {
    rating.$gte = query.minRating;
  }
  if (query.maxRating !== undefined) {
    rating.$lte = query.maxRating;
  }
  if (Object.keys(rating).length) {
    filters.push({ rating });
  }

  const releaseYear = {};
  const minimumYear = [query.year, query.minYear]
    .filter((value) => value !== undefined)
    .reduce((minimum, value) => Math.max(minimum, value), -Infinity);
  const maximumYear = [query.year, query.maxYear]
    .filter((value) => value !== undefined)
    .reduce((maximum, value) => Math.min(maximum, value), Infinity);
  if (minimumYear !== -Infinity) {
    releaseYear.$gte = minimumYear;
  }
  if (maximumYear !== Infinity) {
    releaseYear.$lte = maximumYear;
  }
  if (Object.keys(releaseYear).length) {
    filters.push({ releaseYear });
  }

  if (query.language) {
    filters.push({ language: query.language });
  }

  if (filters.length === 0) {
    return {};
  }
  return filters.length === 1 ? filters[0] : { $and: filters };
}

export function buildMovieSort(sort) {
  switch (sort) {
    case 'rating_desc':
      return { rating: -1, movieId: 1 };
    case 'rating_asc':
      return { rating: 1, movieId: 1 };
    case 'year_desc':
      return { releaseYear: -1, movieId: 1 };
    case 'year_asc':
      return { releaseYear: 1, movieId: 1 };
    case 'title_desc':
      return { title: -1, movieId: 1 };
    case 'title_asc':
    default:
      return { title: 1, movieId: 1 };
  }
}

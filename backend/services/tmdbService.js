import '../config/env.js';

const TMDB_API_BASE = 'https://api.themoviedb.org/3';
const MAX_ATTEMPTS = 3;
const DEFAULT_TIMEOUT_MS = 12_000;
const MAX_RETRY_WAIT_MS = 5_000;

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function retryDelay(response, attempt) {
  const retryAfter = response.headers.get('retry-after');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) {
      return Math.min(Math.max(seconds * 1000, 0), MAX_RETRY_WAIT_MS);
    }
    const dateDelay = Date.parse(retryAfter) - Date.now();
    if (Number.isFinite(dateDelay)) {
      return Math.min(Math.max(dateDelay, 0), MAX_RETRY_WAIT_MS);
    }
  }
  return Math.min(250 * 2 ** (attempt - 1), MAX_RETRY_WAIT_MS);
}

function getImageSizes(configuration, kind) {
  const sizes = configuration?.images?.[`${kind}_sizes`];
  if (!Array.isArray(sizes) || sizes.length === 0) {
    throw new Error('TMDB image configuration does not include supported sizes.');
  }
  return sizes;
}

export function selectImageSize(availableSizes, preferredSize) {
  if (availableSizes.includes(preferredSize)) return preferredSize;
  const preferredWidth = Number(preferredSize.replace(/^w/, ''));
  const widths = availableSizes
    .filter((size) => /^w\d+$/.test(size))
    .map((size) => ({ size, width: Number(size.slice(1)) }))
    .sort((left, right) => left.width - right.width);

  return (
    widths.find(({ width }) => width >= preferredWidth)?.size ??
    widths.at(-1)?.size ??
    (availableSizes.includes('original') ? 'original' : availableSizes[0])
  );
}

export function buildTmdbImageUrl(configuration, path, kind, preferredSize) {
  if (typeof path !== 'string' || !/^\/[^/].*/.test(path)) return null;
  const baseUrl = configuration?.images?.secure_base_url;
  if (typeof baseUrl !== 'string') {
    throw new Error('TMDB image configuration is missing its secure base URL.');
  }

  let parsedBase;
  try {
    parsedBase = new URL(baseUrl);
  } catch {
    throw new Error('TMDB image configuration contains an invalid base URL.');
  }
  if (parsedBase.protocol !== 'https:') {
    throw new Error('TMDB image configuration does not use HTTPS.');
  }

  const size = selectImageSize(getImageSizes(configuration, kind), preferredSize);
  return `${parsedBase.href.replace(/\/?$/, '/').replace(/\/$/, '')}/${size}${path}`;
}

export function createTmdbService({
  token = process.env.TMDB_READ_ACCESS_TOKEN,
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxAttempts = MAX_ATTEMPTS,
  sleep = wait,
} = {}) {
  async function requestJson(path, parameters = {}) {
    const accessToken = token?.trim();
    if (!accessToken) {
      throw new Error(
        'TMDB_READ_ACCESS_TOKEN is not configured in backend/.env.',
      );
    }
    if (typeof fetchImpl !== 'function') {
      throw new Error('This Node.js runtime does not provide an HTTP fetch API.');
    }

    const url = new URL(`${TMDB_API_BASE}${path}`);
    for (const [key, value] of Object.entries(parameters)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }

    const attempts = Math.min(Math.max(Math.trunc(maxAttempts), 1), MAX_ATTEMPTS);
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      let response;

      try {
        response = await fetchImpl(url, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          signal: controller.signal,
        });

        if (
          (response.status === 429 || response.status >= 500) &&
          attempt < attempts
        ) {
          await sleep(retryDelay(response, attempt));
          continue;
        }
        if (!response.ok) {
          if (response.status === 401) {
            throw new Error(
              'TMDB rejected the configured read access token (HTTP 401).',
            );
          }
          throw new Error(`TMDB API request failed (HTTP ${response.status}).`);
        }

        try {
          return await response.json();
        } catch {
          throw new Error('TMDB returned an invalid JSON response.');
        }
      } catch (error) {
        if (error.message.startsWith('TMDB ')) throw error;
        if (attempt === attempts) {
          throw new Error(
            controller.signal.aborted
              ? 'TMDB API request timed out after bounded retries.'
              : 'TMDB API request failed after bounded retries.',
            { cause: error },
          );
        }
        await sleep(Math.min(250 * 2 ** (attempt - 1), MAX_RETRY_WAIT_MS));
      } finally {
        clearTimeout(timeout);
      }
    }

    throw new Error('TMDB API request failed after bounded retries.');
  }

  return {
    getConfiguration() {
      return requestJson('/configuration');
    },
    searchMovies({ query, year, language, page = 1 }) {
      return requestJson('/search/movie', {
        query,
        year,
        language,
        page,
        include_adult: false,
      });
    },
    getAlternativeTitles(movieId) {
      return requestJson(`/movie/${encodeURIComponent(movieId)}/alternative_titles`);
    },
  };
}

export const tmdbImageSizes = Object.freeze({
  movieCardPoster: 'w500',
  thumbnailPoster: 'w342',
  heroBackdrop: 'w1280',
});

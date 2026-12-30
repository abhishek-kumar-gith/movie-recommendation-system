import {
  buildTmdbImageUrl,
  tmdbImageSizes,
} from './tmdbService.js';
import {
  matchMovieToTmdb,
  normalizeTmdbTitle,
  tmdbLocaleForLanguage,
} from '../utils/tmdbMatching.js';

const ALLOWED_METADATA_FIELDS = new Set([
  'tmdbId',
  'posterUrl',
  'backdropUrl',
]);
const MAX_SEARCH_PAGES = 20;

export function isValidHttpsImageUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname);
  } catch {
    return false;
  }
}

async function findCandidates(movie, tmdbService) {
  const titleQueries = [
    movie.title,
    movie.originalTitle ?? movie.original_title,
  ]
    .filter((title) => typeof title === 'string' && title.trim())
    .filter(
      (title, index, titles) =>
        titles.findIndex(
          (candidate) =>
            normalizeTmdbTitle(candidate) === normalizeTmdbTitle(title),
        ) === index,
    );
  const language = tmdbLocaleForLanguage(movie.language);
  const candidates = new Map();
  let searchResultsComplete = true;

  async function collectSearchPages(query, year) {
    const firstPage = await tmdbService.searchMovies({
      query,
      year,
      language,
      page: 1,
    });
    const totalPages = Math.max(1, Number(firstPage.total_pages) || 1);
    const pagesToFetch = Math.min(totalPages, MAX_SEARCH_PAGES);
    const results = [...(firstPage.results ?? [])];

    for (let page = 2; page <= pagesToFetch; page += 1) {
      const result = await tmdbService.searchMovies({
        query,
        year,
        language,
        page,
      });
      results.push(...(result.results ?? []));
    }
    if (totalPages > MAX_SEARCH_PAGES) searchResultsComplete = false;
    for (const candidate of results) {
      candidates.set(Number(candidate.id), candidate);
    }
  }

  for (const query of titleQueries) {
    await collectSearchPages(query, movie.releaseYear);
  }

  const initialMatch = matchMovieToTmdb(
    movie,
    [...candidates.values()],
    { searchComplete: searchResultsComplete },
  );
  if (initialMatch.status !== 'matched' && titleQueries[0]) {
    await collectSearchPages(titleQueries[0]);
  }

  const expectedYear = String(movie.releaseYear);
  const expectedLanguage = tmdbLocaleForLanguage(movie.language)?.split('-')[0];
  if (typeof tmdbService.getAlternativeTitles === 'function') {
    const aliasCandidates = [...candidates.values()]
      .filter((candidate) => {
        const titleVariants = [candidate.title, candidate.original_title]
          .filter((title) => typeof title === 'string')
          .map(normalizeTmdbTitle);
        const alreadyMatches = titleQueries.some((title) =>
          titleVariants.includes(normalizeTmdbTitle(title)),
        );
        return (
          !alreadyMatches &&
          candidate.release_date?.slice(0, 4) === expectedYear &&
          candidate.original_language === expectedLanguage
        );
      })
      .slice(0, 5);

    await Promise.all(
      aliasCandidates.map(async (candidate) => {
        const result = await tmdbService.getAlternativeTitles(candidate.id);
        candidate.alternativeTitles = (result.titles ?? [])
          .map((alternative) => alternative.title)
          .filter((title) => typeof title === 'string');
      }),
    );
  }

  return {
    candidates: [...candidates.values()],
    searchComplete: searchResultsComplete,
  };
}

export async function planMovieEnrichment(
  movie,
  { tmdbService, configuration, refresh = false },
) {
  const { candidates, searchComplete } = await findCandidates(
    movie,
    tmdbService,
  );
  const match = matchMovieToTmdb(movie, candidates, { searchComplete });
  const plan = {
    movieId: movie.movieId,
    title: movie.title,
    releaseYear: movie.releaseYear,
    language: movie.language,
    status: match.status,
    matchReason: match.matchReason,
    tmdbId: match.candidate?.id ?? null,
    posterAvailable: Boolean(match.candidate?.poster_path),
    backdropAvailable: Boolean(match.candidate?.backdrop_path),
    candidates: match.candidates,
    updates: {},
  };

  if (match.status !== 'matched') return plan;

  if (refresh || !movie.tmdbId) {
    plan.updates.tmdbId = match.candidate.id;
  }

  if (match.candidate.poster_path) {
    if (refresh || !isValidHttpsImageUrl(movie.posterUrl)) {
      plan.updates.posterUrl = buildTmdbImageUrl(
        configuration,
        match.candidate.poster_path,
        'poster',
        tmdbImageSizes.movieCardPoster,
      );
    }
  } else if (refresh) {
    plan.updates.posterUrl = null;
  }

  if (match.candidate.backdrop_path) {
    if (refresh || !isValidHttpsImageUrl(movie.backdropUrl)) {
      plan.updates.backdropUrl = buildTmdbImageUrl(
        configuration,
        match.candidate.backdrop_path,
        'backdrop',
        tmdbImageSizes.heroBackdrop,
      );
    }
  } else if (refresh) {
    plan.updates.backdropUrl = null;
  }

  return plan;
}

export async function planMovieEnrichmentBatch(
  movies,
  { tmdbService, configuration, refresh = false, concurrency = 2 },
) {
  const plans = new Array(movies.length);
  let nextIndex = 0;
  const workerCount = Math.min(
    movies.length,
    Math.max(1, Math.trunc(concurrency)),
  );

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < movies.length) {
        const index = nextIndex;
        nextIndex += 1;
        const movie = movies[index];
        try {
          plans[index] = await planMovieEnrichment(movie, {
            tmdbService,
            configuration,
            refresh,
          });
        } catch (error) {
          plans[index] = {
            movieId: movie.movieId,
            title: movie.title,
            releaseYear: movie.releaseYear,
            language: movie.language,
            status: 'error',
            error: error.message,
            posterAvailable: false,
            backdropAvailable: false,
            candidates: [],
            updates: {},
          };
        }
      }
    }),
  );

  return plans;
}

export async function applyApprovedEnrichment(plans, movieModel) {
  const results = [];
  for (const plan of plans) {
    if (plan.status !== 'matched' || Object.keys(plan.updates).length === 0) {
      continue;
    }

    const updates = Object.fromEntries(
      Object.entries(plan.updates).filter(([field]) =>
        ALLOWED_METADATA_FIELDS.has(field),
      ),
    );
    if (Object.keys(updates).length === 0) continue;

    const result = await movieModel.updateOne(
      { movieId: plan.movieId },
      { $set: updates },
      { runValidators: true },
    );
    results.push({
      movieId: plan.movieId,
      matchedCount: result.matchedCount ?? result.n ?? 0,
      modifiedCount: result.modifiedCount ?? result.nModified ?? 0,
    });
  }
  return results;
}

const LANGUAGE_CODES = Object.freeze({
  English: 'en',
  Hindi: 'hi',
  Kannada: 'kn',
  Malayalam: 'ml',
  Tamil: 'ta',
  Telugu: 'te',
});

export function tmdbLocaleForLanguage(language) {
  const code = LANGUAGE_CODES[language];
  return code ? `${code}-${code === 'en' ? 'US' : 'IN'}` : undefined;
}

export function normalizeTmdbTitle(title) {
  if (typeof title !== 'string') return '';
  return title
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{Letter}\p{Number}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function movieTitleVariants(movie) {
  return [movie.title, movie.originalTitle, movie.original_title]
    .filter((title) => typeof title === 'string' && title.trim())
    .map(normalizeTmdbTitle)
    .filter(Boolean);
}

function candidateTitleVariants(candidate) {
  return [
    candidate.title,
    candidate.original_title,
    ...(candidate.alternativeTitles ?? []),
  ]
    .filter((title) => typeof title === 'string' && title.trim())
    .map(normalizeTmdbTitle)
    .filter(Boolean);
}

function hasNonLatinTitle(candidate) {
  return [candidate.title, candidate.original_title].some(
    (title) =>
      typeof title === 'string' &&
      /\p{Letter}/u.test(title) &&
      /[^\p{Script=Latin}\p{Number}\p{Punctuation}\p{Separator}]/u.test(title),
  );
}

function candidateSummary(candidate, titleMatches, expectedYear) {
  const releaseYear = candidate.release_date?.slice(0, 4) ?? null;
  return {
    tmdbId: candidate.id,
    title: candidate.title ?? null,
    originalTitle: candidate.original_title ?? null,
    releaseYear,
    originalLanguage: candidate.original_language ?? null,
    titleMatches,
    yearMatches: releaseYear === String(expectedYear),
  };
}

export function matchMovieToTmdb(
  movie,
  candidates,
  { searchComplete = true } = {},
) {
  const movieTitles = movieTitleVariants(movie);
  const expectedYear = String(movie.releaseYear);
  const expectedLanguage =
    LANGUAGE_CODES[movie.language] ?? movie.originalLanguageCode;
  const uniqueCandidates = [
    ...new Map(
      candidates
        .filter(
          (candidate) =>
            Number.isInteger(Number(candidate.id)) && Number(candidate.id) > 0,
        )
        .map((candidate) => [Number(candidate.id), candidate]),
    ).values(),
  ];

  const evaluated = uniqueCandidates.map((candidate) => {
    const candidateTitles = candidateTitleVariants(candidate);
    const titleMatch = movieTitles.some((title) =>
      candidateTitles.includes(title),
    );
    const releaseYear = candidate.release_date?.slice(0, 4) ?? '';
    return {
      candidate,
      titleMatch,
      yearMatch: releaseYear === expectedYear,
      languageMatch:
        Boolean(expectedLanguage) &&
        candidate.original_language === expectedLanguage,
    };
  });
  const exactMatches = evaluated.filter(
    (result) => result.titleMatch && result.yearMatch,
  );

  if (!searchComplete && exactMatches.length > 0) {
    return {
      status: 'ambiguous',
      matchReason: 'candidate-search-results-truncated',
      candidate: null,
      candidates: exactMatches.map(({ candidate }) =>
        candidateSummary(candidate, true, expectedYear),
      ),
    };
  }

  if (exactMatches.length === 1) {
    const [{ candidate }] = exactMatches;
    return {
      status: 'matched',
      matchReason: 'exact-title-and-release-year',
      candidate,
      candidates: [candidateSummary(candidate, true, expectedYear)],
    };
  }

  if (exactMatches.length > 1) {
    const languageMatches = exactMatches.filter((result) => result.languageMatch);
    if (languageMatches.length === 1) {
      const [{ candidate }] = languageMatches;
      return {
        status: 'matched',
        matchReason: 'exact-title-year-and-original-language',
        candidate,
        candidates: exactMatches.map(({ candidate: result }) =>
          candidateSummary(result, true, expectedYear),
        ),
      };
    }

    return {
      status: 'ambiguous',
      matchReason: 'multiple-exact-title-and-year-candidates',
      candidate: null,
      candidates: exactMatches.map(({ candidate }) =>
        candidateSummary(candidate, true, expectedYear),
      ),
    };
  }

  const localizedMatches = evaluated.filter(
    (result) =>
      result.yearMatch &&
      result.languageMatch &&
      hasNonLatinTitle(result.candidate),
  );
  if (!searchComplete && localizedMatches.length > 0) {
    return {
      status: 'ambiguous',
      matchReason: 'candidate-search-results-truncated',
      candidate: null,
      candidates: localizedMatches.map(({ candidate }) =>
        candidateSummary(candidate, false, expectedYear),
      ),
    };
  }
  if (localizedMatches.length === 1) {
    const [{ candidate }] = localizedMatches;
    return {
      status: 'matched',
      matchReason: 'unique-localized-title-year-and-language',
      candidate,
      candidates: [candidateSummary(candidate, false, expectedYear)],
    };
  }
  if (localizedMatches.length > 1) {
    return {
      status: 'ambiguous',
      matchReason: 'multiple-localized-title-year-and-language-candidates',
      candidate: null,
      candidates: localizedMatches.map(({ candidate }) =>
        candidateSummary(candidate, false, expectedYear),
      ),
    };
  }

  const diagnosticCandidates = evaluated
    .map((result) => ({
      ...result,
      yearDistance: result.candidate.release_date
        ? Math.abs(
            Number(result.candidate.release_date.slice(0, 4)) -
              Number(expectedYear),
          )
        : Number.POSITIVE_INFINITY,
    }))
    .sort(
      (left, right) =>
        Number(right.titleMatch) - Number(left.titleMatch) ||
        left.yearDistance - right.yearDistance ||
        Number(right.languageMatch) - Number(left.languageMatch),
    )
    .slice(0, 5);

  return {
    status: 'unmatched',
    matchReason: 'no-exact-title-and-release-year-candidate',
    candidate: null,
    candidates: diagnosticCandidates.map(({ candidate, titleMatch }) =>
      candidateSummary(candidate, titleMatch, expectedYear),
    ),
  };
}

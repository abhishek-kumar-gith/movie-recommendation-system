import { normalizeLanguageName } from './datasetUtils.js';

const FACTOR_WEIGHTS = Object.freeze({
  genre: 0.4,
  rating: 0.2,
  language: 0.15,
  activity: 0.25,
});

function normalizedSet(values, normalize = (value) => value) {
  return new Set(
    (Array.isArray(values) ? values : [])
      .filter((value) => typeof value === 'string')
      .map((value) => normalize(value).toLowerCase())
      .filter(Boolean),
  );
}

function clamp(value, minimum = 0, maximum = 1) {
  return Math.max(minimum, Math.min(maximum, value));
}

function genreSimilarity(left, right) {
  const leftGenres = normalizedSet(left.genres);
  const rightGenres = normalizedSet(right.genres);
  if (leftGenres.size === 0 || rightGenres.size === 0) {
    return 0;
  }
  const intersection = [...leftGenres].filter((genre) => rightGenres.has(genre)).length;
  const union = new Set([...leftGenres, ...rightGenres]).size;
  return intersection / union;
}

export function calculateActivityAffinity(movie, signals) {
  if (!Array.isArray(signals) || signals.length === 0) {
    return null;
  }

  let weightedDifference = 0;
  let totalWeight = 0;
  for (const signal of signals) {
    const similarity =
      genreSimilarity(movie, signal.movie) * 0.65 +
      (normalizeLanguageName(movie.language).toLowerCase() ===
      normalizeLanguageName(signal.movie.language).toLowerCase()
        ? 0.2
        : 0) +
      (1 - Math.abs(movie.rating - signal.movie.rating) / 10) * 0.15;
    const weight = signal.weight;
    weightedDifference +=
      weight * signal.polarity * (clamp(similarity) - 0.5);
    totalWeight += weight;
  }

  return clamp(0.5 + weightedDifference / (1 + totalWeight));
}

export function calculateRecommendation(movie, preferences, signals = []) {
  const dislikedIds = new Set(
    signals
      .filter((signal) => signal.polarity < 0)
      .map((signal) => signal.movie.movieId),
  );
  if (dislikedIds.has(movie.movieId)) {
    return null;
  }
  if (movie.rating < preferences.minimumRating) {
    return null;
  }

  const preferredGenres = normalizedSet(preferences.favoriteGenres);
  const movieGenres = normalizedSet(movie.genres);
  const matchedGenres = (movie.genres ?? []).filter((genre) =>
    preferredGenres.has(genre.toLowerCase()),
  );
  const preferredLanguages = normalizedSet(
    preferences.preferredLanguages,
    normalizeLanguageName,
  );
  const weights = [];
  let weightedScore = 0;

  if (preferredGenres.size > 0) {
    const genreScore =
      [...movieGenres].filter((genre) => preferredGenres.has(genre)).length /
      preferredGenres.size;
    weights.push(FACTOR_WEIGHTS.genre);
    weightedScore += genreScore * FACTOR_WEIGHTS.genre;
  }

  const ratingScore = clamp(movie.rating / 10);
  weights.push(FACTOR_WEIGHTS.rating);
  weightedScore += ratingScore * FACTOR_WEIGHTS.rating;

  if (preferredLanguages.size > 0) {
    const languageScore = preferredLanguages.has(
      normalizeLanguageName(movie.language).toLowerCase(),
    )
      ? 1
      : 0;
    weights.push(FACTOR_WEIGHTS.language);
    weightedScore += languageScore * FACTOR_WEIGHTS.language;
  }

  const activityScore = calculateActivityAffinity(movie, signals);
  if (activityScore !== null) {
    weights.push(FACTOR_WEIGHTS.activity);
    weightedScore += activityScore * FACTOR_WEIGHTS.activity;
  }

  const normalizedScore =
    weights.length === 0 ? 0 : (weightedScore / weights.reduce((sum, weight) => sum + weight, 0)) * 100;
  const reasons = [];
  if (matchedGenres.length > 0) {
    reasons.push(`Matches your ${matchedGenres.join(', ')} genre preference.`);
  }
  if (preferredLanguages.has(normalizeLanguageName(movie.language).toLowerCase())) {
    reasons.push(`Available in your preferred language, ${movie.language}.`);
  }
  if (movie.rating >= 7.5) {
    reasons.push(`Highly rated at ${Number(movie.rating).toFixed(1)}/10.`);
  }
  if (activityScore !== null && activityScore >= 0.65) {
    reasons.push('Similar to movies you liked, saved, or recently viewed.');
  }
  if (reasons.length === 0) {
    reasons.push('A strong match based on your selected preferences.');
  }

  return {
    movie,
    matchScore: Math.round(normalizedScore * 10) / 10,
    matchedGenres,
    reasons,
  };
}

export function compareRecommendations(left, right) {
  return (
    right.matchScore - left.matchScore ||
    right.movie.rating - left.movie.rating ||
    left.movie.title.localeCompare(right.movie.title) ||
    left.movie.movieId.localeCompare(right.movie.movieId)
  );
}

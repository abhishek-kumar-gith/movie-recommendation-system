import Movie from '../models/Movie.js';
import { normalizeLanguageName } from '../utils/datasetUtils.js';
import { HttpError } from '../utils/httpError.js';

const MOVIE_ID_PATTERN = /^MOV\d{3,}$/;

function parseLimit(value) {
  if (value === undefined) {
    return 8;
  }
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new HttpError(400, 'limit must be a positive integer.');
  }
  const limit = Number(value);
  if (limit > 20) {
    throw new HttpError(400, 'limit cannot exceed 20.');
  }
  return limit;
}

function similarityScore(source, candidate) {
  const sourceGenres = new Set((source.genres ?? []).map((genre) => genre.toLowerCase()));
  const candidateGenres = new Set((candidate.genres ?? []).map((genre) => genre.toLowerCase()));
  const sharedGenres = (candidate.genres ?? []).filter((genre) =>
    sourceGenres.has(genre.toLowerCase()),
  );
  const union = new Set([...sourceGenres, ...candidateGenres]).size;
  const genreScore = union ? sharedGenres.length / union : 0;
  const ratingScore = 1 - Math.abs(source.rating - candidate.rating) / 10;
  const sameLanguage =
    normalizeLanguageName(source.language).toLowerCase() ===
    normalizeLanguageName(candidate.language).toLowerCase();
  const languageWeight = source.language && candidate.language ? 0.15 : 0;
  const baseWeight = 0.85 + languageWeight;
  const score =
    (genreScore * 0.6 + ratingScore * 0.25 + (sameLanguage ? languageWeight : 0)) /
    baseWeight;

  return {
    movie: candidate,
    matchScore: Math.round(score * 1000) / 10,
    matchedGenres: sharedGenres,
    reasons: [
      ...(sharedGenres.length
        ? [`Shares ${sharedGenres.join(', ')} genre${sharedGenres.length === 1 ? '' : 's'}.`]
        : []),
      ...(sameLanguage ? [`Also available in ${candidate.language}.`] : []),
      ...(Math.abs(source.rating - candidate.rating) <= 1
        ? ['Has a similar audience rating.']
        : []),
    ],
  };
}

export function createSimilarMovieService(MovieModel = Movie) {
  return {
    async getSimilarMovies(rawMovieId, rawLimit) {
      if (
        typeof rawMovieId !== 'string' ||
        !MOVIE_ID_PATTERN.test(rawMovieId.trim().toUpperCase())
      ) {
        throw new HttpError(400, 'Movie ID must use the public MOV001 format.');
      }
      const movieId = rawMovieId.trim().toUpperCase();
      const limit = parseLimit(rawLimit);
      const sourceMovie = await MovieModel.findOne({ movieId }).lean().exec();
      if (!sourceMovie) {
        throw new HttpError(404, 'Movie not found.');
      }

      const conditions = [];
      if (sourceMovie.genres?.length) {
        conditions.push({ genres: { $in: sourceMovie.genres } });
      }
      if (sourceMovie.language) {
        conditions.push({ language: sourceMovie.language });
      }
      const candidates = conditions.length
        ? await MovieModel.find({
            movieId: { $ne: sourceMovie.movieId },
            $or: conditions,
          })
            .lean()
            .exec()
        : [];
      const data = candidates
        .map((candidate) => similarityScore(sourceMovie, candidate))
        .sort(
          (left, right) =>
            right.matchScore - left.matchScore ||
            right.movie.rating - left.movie.rating ||
            left.movie.title.localeCompare(right.movie.title) ||
            left.movie.movieId.localeCompare(right.movie.movieId),
        )
        .slice(0, limit);

      return { sourceMovie, data };
    },
  };
}

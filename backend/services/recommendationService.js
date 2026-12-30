import Movie from '../models/Movie.js';
import User from '../models/User.js';
import UserInteraction from '../models/UserInteraction.js';
import WatchlistEntry from '../models/WatchlistEntry.js';
import {
  calculateRecommendation,
  compareRecommendations,
} from '../utils/recommendationUtils.js';
import { HttpError } from '../utils/httpError.js';

const MAX_RECOMMENDATION_LIMIT = 100;
const RECENT_VIEW_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

function parseLimit(value) {
  if (value === undefined) {
    return 12;
  }
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new HttpError(400, 'limit must be a positive integer.');
  }
  const limit = Number(value);
  if (limit > MAX_RECOMMENDATION_LIMIT) {
    throw new HttpError(400, `limit cannot exceed ${MAX_RECOMMENDATION_LIMIT}.`);
  }
  return limit;
}

function hasPreferences(preferences) {
  return (
    preferences.favoriteGenres.length > 0 ||
    preferences.preferredLanguages.length > 0 ||
    preferences.minimumRating > 0
  );
}

export function createRecommendationService({
  UserModel = User,
  MovieModel = Movie,
  InteractionModel = UserInteraction,
  WatchlistModel = WatchlistEntry,
} = {}) {
  async function getActivitySignals(userId) {
    const [interactions, watchlist] = await Promise.all([
      InteractionModel.find({ userId }).sort({ updatedAt: -1 }).limit(200).lean().exec(),
      WatchlistModel.find({ userId }).sort({ createdAt: -1 }).limit(200).lean().exec(),
    ]);
    const movieIds = [
      ...new Set([
        ...interactions.map(({ movieId }) => movieId),
        ...watchlist.map(({ movieId }) => movieId),
      ]),
    ];
    const movies = await MovieModel.find({ movieId: { $in: movieIds } }).lean().exec();
    const movieById = new Map(movies.map((movie) => [movie.movieId, movie]));
    const signals = [];
    const includedMovieIds = new Set();
    const recentThreshold = Date.now() - RECENT_VIEW_WINDOW_MS;

    for (const interaction of interactions) {
      const movie = movieById.get(interaction.movieId);
      if (!movie) {
        continue;
      }
      if (interaction.action === 'like' || interaction.action === 'dislike') {
        signals.push({
          movie,
          weight: 1,
          polarity: interaction.action === 'like' ? 1 : -1,
        });
        includedMovieIds.add(movie.movieId);
      } else if (
        interaction.viewedAt &&
        new Date(interaction.viewedAt).getTime() >= recentThreshold
      ) {
        signals.push({ movie, weight: 0.25, polarity: 1 });
        includedMovieIds.add(movie.movieId);
      }
    }

    for (const entry of watchlist) {
      const movie = movieById.get(entry.movieId);
      if (movie && !includedMovieIds.has(movie.movieId)) {
        signals.push({ movie, weight: 0.65, polarity: 1 });
        includedMovieIds.add(movie.movieId);
      }
    }
    return signals;
  }

  return {
    async getPersonalized(userId, rawLimit) {
      const limit = parseLimit(rawLimit);
      const user = await UserModel.findById(userId).lean().exec();
      if (!user) {
        throw new HttpError(404, 'User not found.');
      }
      const preferences = {
        favoriteGenres: user.preferences?.favoriteGenres ?? [],
        preferredLanguages: user.preferences?.preferredLanguages ?? [],
        minimumRating: user.preferences?.minimumRating ?? 0,
      };
      const minimumRating = preferences.minimumRating;
      const movies = await MovieModel.find({ rating: { $gte: minimumRating } })
        .sort({ rating: -1, title: 1, movieId: 1 })
        .lean()
        .exec();
      const signals = await getActivitySignals(userId);

      if (!hasPreferences(preferences)) {
        const dislikedIds = new Set(
          signals
            .filter((signal) => signal.polarity < 0)
            .map((signal) => signal.movie.movieId),
        );
        const data = movies
          .filter((movie) => !dislikedIds.has(movie.movieId))
          .slice(0, limit)
          .map((movie) => ({
            movie,
            matchScore: Math.round(movie.rating * 10) / 10,
            matchedGenres: [],
            reasons: ['Top-rated movie from the catalog while you set preferences.'],
          }));
        return {
          data,
          fallback: true,
          message: 'Top-rated movies are shown until you choose your preferences.',
          adjustPreferences: true,
        };
      }

      const data = movies
        .map((movie) => calculateRecommendation(movie, preferences, signals))
        .filter(Boolean)
        .sort(compareRecommendations)
        .slice(0, limit);
      return {
        data,
        fallback: false,
        message:
          data.length > 0
            ? 'Personalized recommendations fetched successfully.'
            : 'No movies meet your minimum rating and selected preferences.',
        adjustPreferences: data.length === 0,
      };
    },
  };
}

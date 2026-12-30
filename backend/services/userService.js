import Movie from '../models/Movie.js';
import User from '../models/User.js';
import UserInteraction from '../models/UserInteraction.js';
import WatchlistEntry from '../models/WatchlistEntry.js';
import { createMovieService } from './movieService.js';
import { toPublicUser } from '../utils/authUtils.js';
import { validatePreferences } from '../utils/preferenceUtils.js';
import { HttpError } from '../utils/httpError.js';

const MOVIE_ID_PATTERN = /^MOV\d{3,}$/;
const MAX_ACTIVITY_RECORDS = 200;

function normalizePublicMovieId(value) {
  if (typeof value !== 'string') {
    throw new HttpError(400, 'Movie ID must be a string.');
  }
  const movieId = value.trim().toUpperCase();
  if (!MOVIE_ID_PATTERN.test(movieId)) {
    throw new HttpError(400, 'Movie ID must use the public MOV001 format.');
  }
  return movieId;
}

export function createUserService({
  UserModel = User,
  MovieModel = Movie,
  InteractionModel = UserInteraction,
  WatchlistModel = WatchlistEntry,
} = {}) {
  const movieService = createMovieService(MovieModel);

  async function requireMovie(movieId) {
    const movie = await MovieModel.findOne({ movieId }).lean().exec();
    if (!movie) {
      throw new HttpError(404, 'Movie not found.');
    }
    return movie;
  }

  async function moviesById(movieIds) {
    if (movieIds.length === 0) {
      return new Map();
    }
    const movies = await MovieModel.find({ movieId: { $in: movieIds } }).lean().exec();
    return new Map(movies.map((movie) => [movie.movieId, movie]));
  }

  return {
    async getPreferences(userId) {
      const user = await UserModel.findById(userId).lean().exec();
      if (!user) {
        throw new HttpError(404, 'User not found.');
      }
      return {
        preferences: user.preferences,
        onboardingCompleted: Boolean(user.onboardingCompleted),
      };
    },

    async updatePreferences(userId, input) {
      const options = await movieService.getFilterOptions();
      const preferences = validatePreferences(input, options);
      const user = await UserModel.findByIdAndUpdate(
        userId,
        { $set: { preferences, onboardingCompleted: true } },
        { returnDocument: 'after', runValidators: true },
      ).exec();
      if (!user) {
        throw new HttpError(404, 'User not found.');
      }
      return toPublicUser(user);
    },

    async getActivity(userId) {
      const interactions = await InteractionModel.find({ userId })
        .sort({ updatedAt: -1, movieId: 1 })
        .limit(MAX_ACTIVITY_RECORDS)
        .lean()
        .exec();
      const movieMap = await moviesById(interactions.map(({ movieId }) => movieId));
      const available = interactions.filter(({ movieId }) => movieMap.has(movieId));
      return {
        interactions: available
          .filter(({ action }) => action)
          .map((entry) => ({
            movieId: entry.movieId,
            action: entry.action,
            updatedAt: entry.updatedAt,
            movie: movieMap.get(entry.movieId),
          })),
        recentlyViewed: available
          .filter(({ viewedAt }) => viewedAt)
          .sort((left, right) => new Date(right.viewedAt) - new Date(left.viewedAt))
          .slice(0, 20)
          .map((entry) => ({
            movieId: entry.movieId,
            viewedAt: entry.viewedAt,
            movie: movieMap.get(entry.movieId),
          })),
      };
    },

    async setInteraction(userId, rawMovieId, input) {
      const movieId = normalizePublicMovieId(rawMovieId);
      await requireMovie(movieId);
      if (
        !input ||
        typeof input !== 'object' ||
        Array.isArray(input) ||
        Object.keys(input).some((key) => key !== 'action') ||
        !['like', 'dislike', 'none'].includes(input.action)
      ) {
        throw new HttpError(400, 'Action must be like, dislike, or none.');
      }

      if (input.action === 'none') {
        const existing = await InteractionModel.findOne({ userId, movieId }).exec();
        if (existing?.viewedAt) {
          existing.action = null;
          await existing.save();
        } else {
          await InteractionModel.deleteOne({ userId, movieId }).exec();
        }
        return { movieId, action: null };
      }

      const interaction = await InteractionModel.findOneAndUpdate(
        { userId, movieId },
        { $set: { action: input.action }, $setOnInsert: { viewedAt: null } },
        {
          returnDocument: 'after',
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        },
      ).exec();
      return {
        movieId: interaction.movieId,
        action: interaction.action,
      };
    },

    async recordView(userId, rawMovieId) {
      const movieId = normalizePublicMovieId(rawMovieId);
      await requireMovie(movieId);
      try {
        await InteractionModel.updateOne(
          { userId, movieId },
          {
            $set: { viewedAt: new Date() },
            $setOnInsert: { userId, movieId, action: null },
          },
          { upsert: true, setDefaultsOnInsert: true },
        ).exec();
      } catch (error) {
        if (error?.code !== 11000) {
          throw error;
        }
        await InteractionModel.updateOne(
          { userId, movieId },
          { $set: { viewedAt: new Date() } },
        ).exec();
      }
      return { movieId, recorded: true };
    },

    async clearBrowsingHistory(userId) {
      await Promise.all([
        InteractionModel.deleteMany({
          userId,
          action: null,
          viewedAt: { $ne: null },
        }).exec(),
        InteractionModel.updateMany(
          { userId, action: { $in: ['like', 'dislike'] }, viewedAt: { $ne: null } },
          { $set: { viewedAt: null } },
        ).exec(),
      ]);
      return { cleared: true };
    },

    async getWatchlist(userId) {
      const entries = await WatchlistModel.find({ userId })
        .sort({ createdAt: -1, movieId: 1 })
        .limit(MAX_ACTIVITY_RECORDS)
        .lean()
        .exec();
      const movieMap = await moviesById(entries.map(({ movieId }) => movieId));
      return entries
        .filter(({ movieId }) => movieMap.has(movieId))
        .map((entry) => ({
          movieId: entry.movieId,
          addedAt: entry.createdAt,
          movie: movieMap.get(entry.movieId),
        }));
    },

    async addToWatchlist(userId, rawMovieId) {
      const movieId = normalizePublicMovieId(rawMovieId);
      await requireMovie(movieId);
      try {
        await WatchlistModel.updateOne(
          { userId, movieId },
          { $setOnInsert: { userId, movieId } },
          { upsert: true, setDefaultsOnInsert: true },
        ).exec();
      } catch (error) {
        if (error?.code !== 11000) {
          throw error;
        }
      }
      return { movieId, saved: true };
    },

    async removeFromWatchlist(userId, rawMovieId) {
      const movieId = normalizePublicMovieId(rawMovieId);
      await WatchlistModel.deleteOne({ userId, movieId }).exec();
      return { movieId, saved: false };
    },
  };
}

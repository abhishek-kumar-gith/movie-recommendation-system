import mongoose from 'mongoose';
import { SUPPORTED_GENRES } from '../utils/datasetUtils.js';

const movieSchema = new mongoose.Schema(
  {
    movieId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    genres: {
      type: [
        {
          type: String,
          trim: true,
          enum: SUPPORTED_GENRES,
        },
      ],
      required: true,
      index: true,
      validate: {
        validator: (genres) =>
          Array.isArray(genres) &&
          genres.length > 0 &&
          genres.every((genre) => typeof genre === 'string' && genre.trim()),
        message: 'At least one valid genre is required.',
      },
    },
    rating: {
      type: Number,
      required: true,
      min: [0, 'Rating must be at least 0.'],
      max: [10, 'Rating must be at most 10.'],
      index: true,
    },
    releaseYear: {
      type: Number,
      required: true,
      min: [1888, 'Release year must be 1888 or later.'],
      validate: [
        {
          validator: Number.isInteger,
          message: 'Release year must be an integer.',
        },
        {
          validator: (year) => year <= new Date().getFullYear(),
          message: 'Release year cannot be in the future.',
        },
      ],
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: null,
    },
    tmdbId: {
      type: Number,
      min: 1,
      default: null,
    },
    posterUrl: {
      type: String,
      trim: true,
      default: null,
    },
    backdropUrl: {
      type: String,
      trim: true,
      default: null,
    },
    language: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    duration: {
      type: Number,
      required: true,
      min: [1, 'Duration must be a positive number of minutes.'],
      validate: {
        validator: Number.isInteger,
        message: 'Duration must be an integer number of minutes.',
      },
    },
  },
  {
    collection: 'movies',
    timestamps: true,
  },
);

const Movie = mongoose.model('Movie', movieSchema);

export default Movie;

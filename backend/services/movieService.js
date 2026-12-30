import { buildMovieFilter, buildMovieSort } from '../utils/searchUtils.js';
import {
  normalizeGenreName,
  normalizeLanguageName,
} from '../utils/datasetUtils.js';

export function createMovieService(MovieModel) {
  return {
    async getGenres() {
      const groupedGenres = await MovieModel.aggregate([
        { $match: { genres: { $type: 'array' } } },
        { $unwind: '$genres' },
        { $match: { genres: { $type: 'string' } } },
        {
          $project: {
            movieDocumentId: '$_id',
            genre: { $trim: { input: '$genres' } },
          },
        },
        { $match: { genre: { $ne: '' } } },
        {
          $group: {
            _id: {
              movieDocumentId: '$movieDocumentId',
              genreKey: { $toLower: '$genre' },
            },
            genre: { $first: '$genre' },
            occurrences: { $sum: 1 },
          },
        },
        { $sort: { '_id.movieDocumentId': 1, genre: 1 } },
      ]).exec();

      const genresByMovie = new Map();
      for (const result of groupedGenres) {
        const genre = normalizeGenreName(result.genre);
        if (!genre) {
          continue;
        }

        const movieId = String(result._id.movieDocumentId);
        if (!genresByMovie.has(movieId)) {
          genresByMovie.set(movieId, new Set());
        }
        genresByMovie.get(movieId).add(genre);
      }

      const movieCounts = new Map();
      for (const genres of genresByMovie.values()) {
        for (const genre of genres) {
          movieCounts.set(genre, (movieCounts.get(genre) ?? 0) + 1);
        }
      }

      return [...movieCounts.entries()]
        .map(([genre, movieCount]) => ({ genre, movieCount }))
        .sort((left, right) => left.genre.localeCompare(right.genre));
    },

    async getFilterOptions() {
      const [genres, aggregationResults] = await Promise.all([
        this.getGenres(),
        MovieModel.aggregate([
          {
            $facet: {
              languages: [
                { $match: { language: { $type: 'string' } } },
                { $project: { language: { $trim: { input: '$language' } } } },
                { $match: { language: { $ne: '' } } },
                {
                  $group: {
                    _id: { $toLower: '$language' },
                    language: { $first: '$language' },
                  },
                },
                { $sort: { language: 1 } },
              ],
              releaseYears: [
                { $match: { releaseYear: { $type: 'number' } } },
                {
                  $group: {
                    _id: null,
                    min: { $min: '$releaseYear' },
                    max: { $max: '$releaseYear' },
                  },
                },
                { $project: { _id: 0, min: 1, max: 1 } },
              ],
              ratings: [
                { $match: { rating: { $type: 'number' } } },
                {
                  $group: {
                    _id: null,
                    min: { $min: '$rating' },
                    max: { $max: '$rating' },
                  },
                },
                { $project: { _id: 0, min: 1, max: 1 } },
              ],
            },
          },
        ]).exec(),
      ]);

      const results = aggregationResults[0] ?? {};
      const languages = [
        ...new Set(
          (results.languages ?? [])
            .map(({ language }) => normalizeLanguageName(language))
            .filter(Boolean),
        ),
      ].sort((left, right) => left.localeCompare(right));

      return {
        genres: genres.map(({ genre }) => genre),
        languages,
        releaseYear: {
          min: results.releaseYears?.[0]?.min ?? null,
          max: results.releaseYears?.[0]?.max ?? null,
        },
        rating: {
          min: results.ratings?.[0]?.min ?? null,
          max: results.ratings?.[0]?.max ?? null,
        },
      };
    },

    async getMovies(query) {
      const filter = buildMovieFilter(query);
      const offset = (query.page - 1) * query.limit;
      const [data, totalMovies] = await Promise.all([
        MovieModel.find(filter)
          .sort(buildMovieSort(query.sort))
          .skip(offset)
          .limit(query.limit)
          .lean()
          .exec(),
        MovieModel.countDocuments(filter),
      ]);
      const totalPages = Math.ceil(totalMovies / query.limit);

      return {
        data,
        pagination: {
          page: query.page,
          limit: query.limit,
          totalMovies,
          totalPages,
          hasNextPage: query.page < totalPages,
          hasPreviousPage: query.page > 1,
        },
      };
    },

    async getMovieById(movieId) {
      return MovieModel.findOne({
        movieId: movieId.trim().toUpperCase(),
      })
        .lean()
        .exec();
    },
  };
}

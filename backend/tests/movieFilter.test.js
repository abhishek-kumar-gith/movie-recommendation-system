import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import test, { after, before } from 'node:test';
import { errorHandler } from '../middleware/errorHandler.js';
import { createMovieRoutes } from '../routes/movieRoutes.js';

const movies = [
  {
    movieId: 'MOV001',
    title: 'Alpha Action',
    genres: ['Action', 'Adventure'],
    rating: 9,
    releaseYear: 2010,
    language: 'Hindi',
  },
  {
    movieId: 'MOV002',
    title: 'Action Comedy',
    genres: ['Action', 'Comedy'],
    rating: 8,
    releaseYear: 2020,
    language: 'English',
  },
  {
    movieId: 'MOV003',
    title: 'Adventure Drama',
    genres: ['Adventure', 'Drama'],
    rating: 7.5,
    releaseYear: 2005,
    language: 'Tamil',
  },
  {
    movieId: 'MOV004',
    title: 'Drama Movie',
    genres: ['Drama'],
    rating: 6,
    releaseYear: 2015,
    language: 'Hindi',
  },
  {
    movieId: 'MOV005',
    title: 'Future Science',
    genres: ['Sci-Fi'],
    rating: 9.5,
    releaseYear: 2023,
    language: 'English',
  },
];

const aggregationGenreRows = [
  { _id: { movieDocumentId: 'MOV001', genreKey: 'action' }, genre: 'Action' },
  { _id: { movieDocumentId: 'MOV001', genreKey: 'adventure' }, genre: 'Adventure' },
  { _id: { movieDocumentId: 'MOV002', genreKey: 'action' }, genre: 'Action' },
  { _id: { movieDocumentId: 'MOV002', genreKey: 'comedy' }, genre: 'Comedy' },
];

function matchesCondition(value, condition) {
  if (!condition || typeof condition !== 'object' || Array.isArray(condition)) {
    return value === condition;
  }

  if ('$regex' in condition) {
    return new RegExp(condition.$regex, condition.$options).test(value);
  }
  if ('$in' in condition) {
    return Array.isArray(value)
      ? value.some((item) => condition.$in.includes(item))
      : condition.$in.includes(value);
  }
  if ('$all' in condition) {
    return Array.isArray(value) && condition.$all.every((item) => value.includes(item));
  }
  if ('$gte' in condition && value < condition.$gte) return false;
  if ('$lte' in condition && value > condition.$lte) return false;
  return true;
}

function matchesMovie(movie, filter) {
  if (filter.$and && !filter.$and.every((part) => matchesMovie(movie, part))) {
    return false;
  }

  return Object.entries(filter).every(([field, condition]) => {
    if (field === '$and') return true;
    return matchesCondition(movie[field], condition);
  });
}

function compareMovies(left, right, sort) {
  for (const [field, direction] of Object.entries(sort)) {
    const comparison =
      typeof left[field] === 'string'
        ? left[field].localeCompare(right[field])
        : left[field] - right[field];
    if (comparison !== 0) return comparison * direction;
  }
  return 0;
}

function createFakeMovieModel() {
  return {
    failAggregation: false,
    aggregate(pipeline) {
      return {
        exec: async () => {
          if (this.failAggregation) {
            throw new Error('Simulated aggregation error');
          }
          if (pipeline.some((stage) => '$facet' in stage)) {
            return [
              {
                languages: [
                  { language: 'English' },
                  { language: 'Hindi' },
                  { language: 'Tamil' },
                ],
                releaseYears: [{ min: 2005, max: 2023 }],
                ratings: [{ min: 6, max: 9.5 }],
              },
            ];
          }
          return aggregationGenreRows;
        },
      };
    },
    find(filter) {
      const query = {
        sortOrder: { title: 1, movieId: 1 },
        offset: 0,
        pageSize: movies.length,
        sort(sortOrder) {
          this.sortOrder = sortOrder;
          return this;
        },
        skip(offset) {
          this.offset = offset;
          return this;
        },
        limit(limit) {
          this.pageSize = limit;
          return this;
        },
        lean() {
          return this;
        },
        async exec() {
          return movies
            .filter((movie) => matchesMovie(movie, filter))
            .sort((left, right) => compareMovies(left, right, this.sortOrder))
            .slice(this.offset, this.offset + this.pageSize);
        },
      };
      return query;
    },
    async countDocuments(filter) {
      return movies.filter((movie) => matchesMovie(movie, filter)).length;
    },
    findOne({ movieId }) {
      return {
        lean() {
          return this;
        },
        async exec() {
          return movies.find((movie) => movie.movieId === movieId) ?? null;
        },
      };
    },
  };
}

const movieModel = createFakeMovieModel();
let server;
let baseUrl;

before(async () => {
  const app = express();
  app.set('query parser', 'extended');
  app.use('/api/movies', createMovieRoutes({ MovieModel: movieModel }));
  app.use(errorHandler);
  server = app.listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}/api/movies`;
});

after(async () => {
  if (server) {
    server.close();
    await once(server, 'close');
  }
});

async function getMovies(query = '') {
  const response = await fetch(`${baseUrl}${query}`);
  return { response, body: await response.json() };
}

test('filters by one genre', async () => {
  const { body } = await getMovies('?genre=Action');

  assert.deepEqual(body.data.map((movie) => movie.movieId), ['MOV002', 'MOV001']);
});

test('matches multiple genres using OR by default', async () => {
  const { body } = await getMovies('?genre=Action%2CSci-Fi');

  assert.deepEqual(body.data.map((movie) => movie.movieId), [
    'MOV002',
    'MOV001',
    'MOV005',
  ]);
});

test('matches every selected genre when genreMatch=all', async () => {
  const { body } = await getMovies('?genre=Action%2CAdventure&genreMatch=all');

  assert.deepEqual(body.data.map((movie) => movie.movieId), ['MOV001']);
});

test('filters minimum and maximum ratings inclusively', async () => {
  const { body } = await getMovies('?minRating=8&maxRating=9');

  assert.deepEqual(body.data.map((movie) => movie.movieId), ['MOV002', 'MOV001']);
});

test('filters an exact release year', async () => {
  const { body } = await getMovies('?year=2010');

  assert.deepEqual(body.data.map((movie) => movie.movieId), ['MOV001']);
});

test('filters an inclusive release-year range', async () => {
  const { body } = await getMovies('?minYear=2010&maxYear=2020');

  assert.deepEqual(body.data.map((movie) => movie.movieId), [
    'MOV002',
    'MOV001',
    'MOV004',
  ]);
});

test('filters language using normalized labels', async () => {
  const { body } = await getMovies('?language=hindi');

  assert.deepEqual(body.data.map((movie) => movie.movieId), ['MOV001', 'MOV004']);
});

test('combines title search and filters using AND', async () => {
  const { body } = await getMovies('?search=action&genre=Action&minRating=8.5');

  assert.deepEqual(body.data.map((movie) => movie.movieId), ['MOV001']);
});

test('supports all requested deterministic sort options', async () => {
  const cases = [
    ['rating_desc', ['MOV005', 'MOV001', 'MOV002', 'MOV003', 'MOV004']],
    ['rating_asc', ['MOV004', 'MOV003', 'MOV002', 'MOV001', 'MOV005']],
    ['year_desc', ['MOV005', 'MOV002', 'MOV004', 'MOV001', 'MOV003']],
    ['year_asc', ['MOV003', 'MOV001', 'MOV004', 'MOV002', 'MOV005']],
    ['title_asc', ['MOV002', 'MOV003', 'MOV001', 'MOV004', 'MOV005']],
    ['title_desc', ['MOV005', 'MOV004', 'MOV001', 'MOV003', 'MOV002']],
  ];

  for (const [sort, expectedIds] of cases) {
    const { response, body } = await getMovies(`?sort=${sort}&limit=100`);
    assert.equal(response.status, 200);
    assert.deepEqual(
      body.data.map((movie) => movie.movieId),
      expectedIds,
      `sort=${sort}`,
    );
  }
});

test('preserves pagination metadata when filters are applied', async () => {
  const { body } = await getMovies('?genre=Action&page=2&limit=1');

  assert.equal(body.data.length, 1);
  assert.deepEqual(body.pagination, {
    page: 2,
    limit: 1,
    totalMovies: 2,
    totalPages: 2,
    hasNextPage: false,
    hasPreviousPage: true,
  });
});

test('returns empty results for valid filters without matches', async () => {
  const { response, body } = await getMovies('?genre=Action&language=Tamil');

  assert.equal(response.status, 200);
  assert.deepEqual(body.data, []);
  assert.equal(body.pagination.totalMovies, 0);
});

test('rejects invalid filter parameter types and unsupported sort values', async () => {
  for (const query of [
    '?genre=Action&genre=Drama',
    '?language%5Bname%5D=Hindi',
    '?genre=Action&genreMatch=xor',
    '?sort=popularity',
    '?unknown=value',
  ]) {
    const { response } = await getMovies(query);
    assert.equal(response.status, 400, query);
  }
});

test('rejects invalid rating values and inverted rating ranges', async () => {
  for (const query of [
    '?minRating=-1',
    '?maxRating=11',
    '?minRating=NaN',
    '?minRating=9&maxRating=8',
  ]) {
    const { response } = await getMovies(query);
    assert.equal(response.status, 400, query);
  }
});

test('rejects invalid years and inverted year ranges', async () => {
  for (const query of [
    '?year=20.5',
    '?year=1887',
    '?minYear=2020&maxYear=2010',
    `?maxYear=${new Date().getFullYear() + 1}`,
  ]) {
    const { response } = await getMovies(query);
    assert.equal(response.status, 400, query);
  }
});

test('returns dynamic filter options', async () => {
  const response = await fetch(`${baseUrl}/filters`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body, {
    success: true,
    message: 'Filter options fetched successfully',
    data: {
      genres: ['Action', 'Adventure', 'Comedy'],
      languages: ['English', 'Hindi', 'Tamil'],
      releaseYear: { min: 2005, max: 2023 },
      rating: { min: 6, max: 9.5 },
    },
  });
});

test('returns an empty result when dynamic filter options are empty', async () => {
  movieModel.aggregate = () => ({ exec: async () => [] });
  const response = await fetch(`${baseUrl}/filters`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body.data, {
    genres: [],
    languages: [],
    releaseYear: { min: null, max: null },
    rating: { min: null, max: null },
  });
  movieModel.aggregate = createFakeMovieModel().aggregate;
});

test('returns a safe 500 response when a filter-options aggregation fails', async () => {
  const originalAggregate = movieModel.aggregate;
  movieModel.aggregate = () => ({
    exec: async () => {
      throw new Error('Simulated database failure');
    },
  });
  try {
    const response = await fetch(`${baseUrl}/filters`);
    const body = await response.json();

    assert.equal(response.status, 500);
    assert.deepEqual(body, {
      success: false,
      message: 'An unexpected server error occurred.',
    });
  } finally {
    movieModel.aggregate = originalAggregate;
  }
});

import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import test, { after, before } from 'node:test';
import { errorHandler } from '../middleware/errorHandler.js';
import { createMovieRoutes } from '../routes/movieRoutes.js';
import {
  buildTitleSearchFilter,
  escapeRegex,
  parseMovieListQuery,
} from '../utils/searchUtils.js';

const movies = [
  { movieId: 'MOV032', title: 'Inception', releaseYear: 2010 },
  { movieId: 'MOV080', title: 'The Inception Case', releaseYear: 2022 },
  { movieId: 'MOV001', title: 'Avengers: Endgame', releaseYear: 2019 },
  { movieId: 'MOV081', title: 'C++: A Movie', releaseYear: 2021 },
  { movieId: 'MOV079', title: 'A Shared Title', releaseYear: 2022 },
  { movieId: 'MOV078', title: 'A Shared Title', releaseYear: 2020 },
  ...Array.from({ length: 11 }, (_, index) => ({
    movieId: `MOV${String(index + 82).padStart(3, '0')}`,
    title: `Sample Movie ${String(index + 1).padStart(2, '0')}`,
    releaseYear: 2000 + index,
  })),
];

function matchesFilter(movie, filter) {
  if (!filter.title) {
    return true;
  }

  const { $regex, $options } = filter.title;
  return new RegExp($regex, $options).test(movie.title);
}

function createFakeMovieModel(records) {
  const model = {
    failReads: false,
    find(filter) {
      const query = {
        sortOrder: null,
        offset: 0,
        limitValue: records.length,
        sort(order) {
          this.sortOrder = order;
          return this;
        },
        skip(offset) {
          this.offset = offset;
          return this;
        },
        limit(value) {
          this.limitValue = value;
          return this;
        },
        lean() {
          return this;
        },
        async exec() {
          if (model.failReads) {
            throw new Error('Simulated database failure details');
          }
          const results = records.filter((movie) => matchesFilter(movie, filter));
          if (this.sortOrder) {
            results.sort(
              (left, right) =>
                left.title.localeCompare(right.title) ||
                left.movieId.localeCompare(right.movieId),
            );
          }
          return results.slice(this.offset, this.offset + this.limitValue);
        },
      };
      return query;
    },
    async countDocuments(filter) {
      if (model.failReads) {
        throw new Error('Simulated database failure details');
      }
      return records.filter((movie) => matchesFilter(movie, filter)).length;
    },
    findOne(filter) {
      return {
        lean() {
          return this;
        },
        async exec() {
          if (model.failReads) {
            throw new Error('Simulated database failure details');
          }
          return (
            records.find((movie) => movie.movieId === filter.movieId) ?? null
          );
        },
      };
    },
  };
  return model;
}

const movieModel = createFakeMovieModel(movies);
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

test('returns a movie for an exact title search', async () => {
  const { response, body } = await getMovies('?search=Inception');

  assert.equal(response.status, 200);
  assert.ok(body.data.some((movie) => movie.title === 'Inception'));
});

test('supports partial title matching', async () => {
  const { body } = await getMovies('?search=incep');

  assert.deepEqual(
    body.data.map((movie) => movie.movieId),
    ['MOV032', 'MOV080'],
  );
});

test('matches titles without regard to case', async () => {
  const { body } = await getMovies('?search=INCEPTION');

  assert.deepEqual(
    body.data.map((movie) => movie.movieId),
    ['MOV032', 'MOV080'],
  );
});

test('returns identical matches for title casing and partial-search variations', async () => {
  const searchInputs = [
    'Inception',
    'inception',
    'INCEPTION',
    'iNcEpTiOn',
    'incep',
    'INCEP',
    'ception',
    '  inception  ',
  ];

  for (const search of searchInputs) {
    const { response, body } = await getMovies(
      `?search=${encodeURIComponent(search)}`,
    );

    assert.equal(response.status, 200, `Expected search "${search}" to succeed`);
    assert.deepEqual(
      body.data.map((movie) => movie.movieId),
      ['MOV032', 'MOV080'],
      `Expected search "${search}" to return the same matching movies`,
    );
  }
});

test('trims search whitespace', async () => {
  const trimmed = await getMovies('?search=Inception');
  const padded = await getMovies('?search=%20%20Inception%20%20');

  assert.deepEqual(padded.body.data, trimmed.body.data);
});

test('treats an empty search as a movie-list request', async () => {
  const { response, body } = await getMovies('?search=%20%20');

  assert.equal(response.status, 200);
  assert.equal(body.pagination.totalMovies, movies.length);
});

test('escapes regex metacharacters rather than treating them as patterns', async () => {
  assert.equal(escapeRegex('.*+?^${}()|[]\\'), '\\.\\*\\+\\?\\^\\$\\{\\}\\(\\)\\|\\[\\]\\\\');
  assert.deepEqual(buildTitleSearchFilter('.*'), {
    title: { $regex: '\\.\\*', $options: 'i' },
  });
  const { response, body } = await getMovies('?search=%2E%2A');

  assert.equal(response.status, 200);
  assert.deepEqual(body.data, []);
});

test('rejects array and object search parameters', async () => {
  const arrayResult = await getMovies(
    '?search=Inception&search=Avengers',
  );
  const objectResult = await getMovies('?search%5Btitle%5D=Inception');

  assert.equal(arrayResult.response.status, 400);
  assert.equal(objectResult.response.status, 400);
  assert.throws(() => parseMovieListQuery({ search: { title: 'Inception' } }), {
    statusCode: 400,
  });
});

test('rejects a search longer than 100 characters', async () => {
  const { response, body } = await getMovies(`?search=${'a'.repeat(101)}`);

  assert.equal(response.status, 400);
  assert.match(body.message, /100 characters or fewer/);
});

test('accepts a search at the 100-character limit', async () => {
  const { response } = await getMovies(`?search=${'a'.repeat(100)}`);

  assert.equal(response.status, 200);
});

test('returns an empty successful result when no title matches', async () => {
  const { response, body } = await getMovies('?search=xyzabc123');

  assert.equal(response.status, 200);
  assert.deepEqual(body.data, []);
  assert.equal(body.pagination.totalMovies, 0);
  assert.equal(body.pagination.totalPages, 0);
});

test('uses default pagination and deterministic ordering', async () => {
  const { body } = await getMovies();

  assert.equal(body.data.length, 12);
  assert.deepEqual(body.pagination, {
    page: 1,
    limit: 12,
    totalMovies: movies.length,
    totalPages: 2,
    hasNextPage: true,
    hasPreviousPage: false,
  });
  assert.deepEqual(
    body.data.map((movie) => movie.title),
    [...body.data.map((movie) => movie.title)].sort((a, b) =>
      a.localeCompare(b),
    ),
  );
  assert.deepEqual(
    body.data
      .filter((movie) => movie.title === 'A Shared Title')
      .map((movie) => movie.movieId),
    ['MOV078', 'MOV079'],
  );
});

test('supports custom pagination', async () => {
  const { body } = await getMovies('?page=2&limit=5');

  assert.equal(body.data.length, 5);
  assert.deepEqual(body.pagination, {
    page: 2,
    limit: 5,
    totalMovies: movies.length,
    totalPages: 4,
    hasNextPage: true,
    hasPreviousPage: true,
  });

  const maximumLimit = await getMovies('?page=1&limit=100');
  assert.equal(maximumLimit.response.status, 200);
  assert.equal(maximumLimit.body.pagination.limit, 100);
  assert.equal(maximumLimit.body.data.length, movies.length);
});

test('rejects invalid page values', async () => {
  for (const value of ['0', '-1', '1.5', 'abc']) {
    const { response } = await getMovies(`?page=${encodeURIComponent(value)}`);
    assert.equal(response.status, 400, `Expected page=${value} to be rejected`);
  }
});

test('rejects invalid or excessive limit values', async () => {
  for (const value of ['0', '-2', '1.5', 'abc', '101']) {
    const { response } = await getMovies(`?limit=${encodeURIComponent(value)}`);
    assert.equal(response.status, 400, `Expected limit=${value} to be rejected`);
  }
});

test('looks up movie details by case-insensitive public movieId', async () => {
  const response = await fetch(`${baseUrl}/mov032`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data.movieId, 'MOV032');
});

test('returns 404 when the movieId does not exist', async () => {
  const response = await fetch(`${baseUrl}/MOV999999`);
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.success, false);
});

test('returns a safe 500 response when a database query fails', async () => {
  movieModel.failReads = true;
  try {
    const { response, body } = await getMovies();

    assert.equal(response.status, 500);
    assert.equal(body.success, false);
    assert.equal(body.message, 'An unexpected server error occurred.');
    assert.equal(JSON.stringify(body).includes('Simulated database failure'), false);
  } finally {
    movieModel.failReads = false;
  }
});

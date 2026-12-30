import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import test, { after, before } from 'node:test';
import { errorHandler } from '../middleware/errorHandler.js';
import { createMovieRoutes } from '../routes/movieRoutes.js';

const aggregationRows = [
  {
    _id: { movieDocumentId: 'movie-1', genreKey: 'action' },
    genre: 'action',
    occurrences: 2,
  },
  {
    _id: { movieDocumentId: 'movie-1', genreKey: 'adventure' },
    genre: 'Adventure',
    occurrences: 1,
  },
  {
    _id: { movieDocumentId: 'movie-2', genreKey: 'action' },
    genre: 'Action',
    occurrences: 1,
  },
  {
    _id: { movieDocumentId: 'movie-2', genreKey: 'sci-fi' },
    genre: 'Sci-Fi',
    occurrences: 1,
  },
  {
    _id: { movieDocumentId: 'movie-2', genreKey: 'science fiction' },
    genre: 'Science Fiction',
    occurrences: 1,
  },
  {
    _id: { movieDocumentId: 'movie-3', genreKey: 'comedy' },
    genre: '  comedy ',
    occurrences: 1,
  },
  {
    _id: { movieDocumentId: 'movie-4', genreKey: '' },
    genre: '   ',
    occurrences: 1,
  },
  {
    _id: { movieDocumentId: 'movie-4', genreKey: 'not-real' },
    genre: 'Not Real',
    occurrences: 1,
  },
];

function createFakeMovieModel() {
  return {
    aggregateRows: aggregationRows,
    failAggregation: false,
    lastPipeline: null,
    aggregate(pipeline) {
      this.lastPipeline = pipeline;
      return {
        exec: async () => {
          if (this.failAggregation) {
            throw new Error('Simulated database aggregation failure');
          }
          return this.aggregateRows;
        },
      };
    },
    find() {
      return {
        sort() {
          return this;
        },
        skip() {
          return this;
        },
        limit() {
          return this;
        },
        lean() {
          return this;
        },
        async exec() {
          return [];
        },
      };
    },
    async countDocuments() {
      return 0;
    },
    findOne({ movieId }) {
      return {
        lean() {
          return this;
        },
        async exec() {
          return movieId === 'MOV001'
            ? { movieId: 'MOV001', title: 'Dangal' }
            : null;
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

async function getGenres() {
  const response = await fetch(`${baseUrl}/genres`);
  return { response, body: await response.json() };
}

test('returns normalized unique genres and accurate per-movie counts', async () => {
  const { response, body } = await getGenres();

  assert.equal(response.status, 200);
  assert.deepEqual(body.data, [
    { genre: 'Action', movieCount: 2 },
    { genre: 'Adventure', movieCount: 1 },
    { genre: 'Comedy', movieCount: 1 },
    { genre: 'Sci-Fi', movieCount: 1 },
  ]);
});

test('counts movies with multiple genres once in each genre', async () => {
  const { body } = await getGenres();
  const counts = new Map(body.data.map(({ genre, movieCount }) => [genre, movieCount]));

  assert.equal(counts.get('Action'), 2);
  assert.equal(counts.get('Adventure'), 1);
  assert.equal(counts.get('Sci-Fi'), 1);
});

test('deduplicates repeated genres and normalization aliases within one movie', async () => {
  const { body } = await getGenres();

  assert.equal(body.data.find(({ genre }) => genre === 'Action').movieCount, 2);
  assert.equal(body.data.find(({ genre }) => genre === 'Sci-Fi').movieCount, 1);
});

test('sorts genre labels alphabetically and reports the unique count', async () => {
  const { body } = await getGenres();
  const genres = body.data.map(({ genre }) => genre);

  assert.deepEqual(genres, [...genres].sort((left, right) => left.localeCompare(right)));
  assert.equal(new Set(genres).size, genres.length);
  assert.equal(body.totalGenres, genres.length);
});

test('returns an empty successful result for an empty collection', async () => {
  movieModel.aggregateRows = [];
  try {
    const { response, body } = await getGenres();

    assert.equal(response.status, 200);
    assert.deepEqual(body, {
      success: true,
      message: 'Genres fetched successfully',
      data: [],
      totalGenres: 0,
    });
  } finally {
    movieModel.aggregateRows = aggregationRows;
  }
});

test('ignores empty, whitespace-only, and unsupported genre values', async () => {
  const { body } = await getGenres();

  assert.equal(body.data.some(({ genre }) => !genre.trim()), false);
  assert.equal(body.data.some(({ genre }) => genre === 'Not Real'), false);
});

test('returns the documented genre API response structure', async () => {
  const { body } = await getGenres();

  assert.equal(body.success, true);
  assert.equal(body.message, 'Genres fetched successfully');
  assert.ok(Array.isArray(body.data));
  assert.ok(body.data.every(
    (item) =>
      typeof item.genre === 'string' &&
      Number.isInteger(item.movieCount) &&
      item.movieCount > 0,
  ));
  assert.equal(body.totalGenres, body.data.length);
});

test('aggregates genres from MongoDB with per-movie deduplication stages', async () => {
  await getGenres();

  const stages = movieModel.lastPipeline;
  assert.ok(stages.some((stage) => '$unwind' in stage));
  assert.ok(stages.some((stage) => '$group' in stage));
  assert.ok(stages.some((stage) => '$project' in stage));
  assert.ok(stages.some((stage) => '$sort' in stage));
  assert.equal(
    stages.find((stage) => '$group' in stage).$group.occurrences.$sum,
    1,
  );
});

test('returns a safe 500 response when MongoDB aggregation fails', async () => {
  movieModel.failAggregation = true;
  try {
    const { response, body } = await getGenres();

    assert.equal(response.status, 500);
    assert.deepEqual(body, {
      success: false,
      message: 'An unexpected server error occurred.',
    });
  } finally {
    movieModel.failAggregation = false;
  }
});

test('matches the static genres route before the movie ID route', async () => {
  const { response, body } = await getGenres();

  assert.equal(response.status, 200);
  assert.equal(body.message, 'Genres fetched successfully');
});

test('keeps movie details lookup working alongside the genres route', async () => {
  const response = await fetch(`${baseUrl}/MOV001`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.data.movieId, 'MOV001');
  assert.equal(body.data.title, 'Dangal');
});

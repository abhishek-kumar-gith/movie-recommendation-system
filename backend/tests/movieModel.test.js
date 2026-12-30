import assert from 'node:assert/strict';
import test from 'node:test';
import Movie from '../models/Movie.js';

function validMovie(overrides = {}) {
  return {
    movieId: 'MOV001',
    title: 'Example Movie',
    genres: ['Drama', 'Romance'],
    rating: 8.5,
    releaseYear: 2020,
    language: 'English',
    duration: 120,
    ...overrides,
  };
}

async function assertFieldInvalid(overrides, field) {
  const movie = new Movie(validMovie(overrides));
  await assert.rejects(movie.validate(), (error) => {
    assert.ok(
      Object.keys(error.errors).some(
        (path) => path === field || path.startsWith(`${field}.`),
      ),
      `Expected a validation error for ${field}; got ${Object.keys(error.errors).join(', ')}`,
    );
    return true;
  });
}

test('accepts a valid movie document without connecting to MongoDB', async () => {
  const movie = new Movie(validMovie());
  await movie.validate();

  assert.equal(movie.movieId, 'MOV001');
  assert.deepEqual(movie.genres, ['Drama', 'Romance']);
  assert.equal(movie.collection.name, 'movies');
});

test('requires movieId', async () => {
  await assertFieldInvalid({ movieId: '' }, 'movieId');
});

test('requires title', async () => {
  await assertFieldInvalid({ title: '' }, 'title');
});

test('requires a non-empty genre array', async () => {
  await assertFieldInvalid({ genres: [] }, 'genres');
});

test('rejects genre labels outside the supported genre list', async () => {
  await assertFieldInvalid({ genres: ['Documentary'] }, 'genres');
});

test('rejects ratings below zero', async () => {
  await assertFieldInvalid({ rating: -0.1 }, 'rating');
});

test('rejects ratings above ten', async () => {
  await assertFieldInvalid({ rating: 10.1 }, 'rating');
});

test('accepts rating boundary values zero and ten', async () => {
  for (const rating of [0, 10]) {
    await new Movie(validMovie({ rating })).validate();
  }
});

test('rejects release years below 1888 and after the current year', async () => {
  await assertFieldInvalid({ releaseYear: 1887 }, 'releaseYear');
  await assertFieldInvalid(
    { releaseYear: new Date().getFullYear() + 1 },
    'releaseYear',
  );
});

test('rejects non-integer release years', async () => {
  await assertFieldInvalid({ releaseYear: 2001.5 }, 'releaseYear');
});

test('requires language', async () => {
  await assertFieldInvalid({ language: ' ' }, 'language');
});

test('requires a positive integer duration', async () => {
  await assertFieldInvalid({ duration: 0 }, 'duration');
  await assertFieldInvalid({ duration: 90.5 }, 'duration');
});

test('description and TMDB image metadata are optional and default to null', async () => {
  const movie = new Movie(validMovie());
  await movie.validate();

  assert.equal(movie.description, null);
  assert.equal(movie.tmdbId, null);
  assert.equal(movie.posterUrl, null);
  assert.equal(movie.backdropUrl, null);
});

test('accepts TMDB image metadata without changing movie attributes', async () => {
  const movie = new Movie(
    validMovie({
      tmdbId: 27205,
      posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
      backdropUrl: 'https://image.tmdb.org/t/p/w1280/backdrop.jpg',
    }),
  );
  await movie.validate();

  assert.equal(movie.tmdbId, 27205);
  assert.equal(movie.posterUrl, 'https://image.tmdb.org/t/p/w500/poster.jpg');
  assert.equal(movie.backdropUrl, 'https://image.tmdb.org/t/p/w1280/backdrop.jpg');
});

test('rejects invalid TMDB identifiers', async () => {
  await assertFieldInvalid({ tmdbId: 0 }, 'tmdbId');
});

test('trims and uppercases movie IDs', () => {
  const movie = new Movie(validMovie({ movieId: '  mov009  ' }));
  assert.equal(movie.movieId, 'MOV009');
});

test('declares timestamps, the movies collection, and required indexes', () => {
  assert.equal(Movie.schema.options.timestamps, true);
  assert.equal(Movie.collection.collectionName, 'movies');

  const indexes = Movie.schema.indexes();
  const indexFor = (field) => indexes.find(([keys]) => keys[field] === 1);

  assert.equal(indexFor('movieId')?.[1].unique, true);
  for (const field of ['title', 'genres', 'rating', 'releaseYear', 'language']) {
    assert.ok(indexFor(field), `Expected an index for ${field}`);
  }
});

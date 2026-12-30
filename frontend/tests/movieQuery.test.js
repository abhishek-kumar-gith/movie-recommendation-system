import assert from 'node:assert/strict';
import test from 'node:test';
import { toMovieApiParams, updateMovieQuery } from '../src/utils/movieQuery.js';

test('serializes supported search and filter parameters for the API', () => {
  const query = new URLSearchParams(
    'search=  inception%20&genre=Action%2CSci-Fi&minRating=7&sort=rating_desc&ignored=unsafe',
  );

  assert.deepEqual(toMovieApiParams(query), {
    search: 'inception',
    genre: 'Action,Sci-Fi',
    minRating: '7',
    sort: 'rating_desc',
  });
});

test('trims search boundaries without changing letter case or other query parameters', () => {
  const query = new URLSearchParams(
    'search=%20%20iNcEpTiOn%20%20&genre=Action&sort=rating_desc&page=2&limit=5',
  );

  assert.deepEqual(toMovieApiParams(query), {
    search: 'iNcEpTiOn',
    genre: 'Action',
    sort: 'rating_desc',
    page: '2',
    limit: '5',
  });
});

test('resets pagination when a filter changes but preserves it for page navigation', () => {
  const current = new URLSearchParams('genre=Action&page=3&limit=12');

  assert.equal(
    updateMovieQuery(current, 'minRating', '8').toString(),
    'genre=Action&limit=12&minRating=8',
  );
  assert.equal(
    updateMovieQuery(current, 'page', '4').toString(),
    'genre=Action&page=4&limit=12',
  );
});

test('removes empty values and stale genre matching mode', () => {
  const current = new URLSearchParams('genre=Action&genreMatch=all&page=2');

  assert.equal(updateMovieQuery(current, 'genre', []).toString(), '');
});

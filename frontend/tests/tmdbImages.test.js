import assert from 'node:assert/strict';
import test from 'node:test';
import { withTmdbImageSize } from '../src/utils/tmdbImages.js';

test('uses TMDB requested image resolution for poster components', () => {
  assert.equal(
    withTmdbImageSize(
      'https://image.tmdb.org/t/p/w500/poster.jpg',
      'w342',
    ),
    'https://image.tmdb.org/t/p/w342/poster.jpg',
  );
});

test('leaves unrelated and malformed artwork URLs unchanged', () => {
  assert.equal(
    withTmdbImageSize('https://cdn.example.com/poster.jpg', 'w342'),
    'https://cdn.example.com/poster.jpg',
  );
  assert.equal(withTmdbImageSize(null, 'w342'), null);
  assert.equal(
    withTmdbImageSize('https://image.tmdb.org/poster.jpg', 'w342'),
    'https://image.tmdb.org/poster.jpg',
  );
});

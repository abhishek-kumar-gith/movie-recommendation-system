import assert from 'node:assert/strict';
import test from 'node:test';
import { selectFeaturedMovies } from '../src/utils/homeMovies.js';

test('guests use the top-rated catalog movies for the hero', () => {
  const topMovies = [{ movieId: 'MOV001' }];
  const personalizedMovies = [{ movieId: 'MOV002' }];

  assert.equal(
    selectFeaturedMovies(null, personalizedMovies, topMovies),
    topMovies,
  );
});

test('authenticated users use their recommendation results instead of global top-rated movies', () => {
  const user = { id: 'user-1' };
  const topMovies = [{ movieId: 'MOV001' }];
  const personalizedMovies = [{ movieId: 'MOV002' }];

  assert.equal(
    selectFeaturedMovies(user, personalizedMovies, topMovies),
    personalizedMovies,
  );
  assert.deepEqual(selectFeaturedMovies(user, [], topMovies), []);
});

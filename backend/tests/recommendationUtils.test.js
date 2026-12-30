import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateRecommendation,
  compareRecommendations,
} from '../utils/recommendationUtils.js';

const preferences = {
  favoriteGenres: ['Action', 'Sci-Fi'],
  preferredLanguages: ['English'],
  minimumRating: 7,
};

test('normalizes available preference weights into a 0–100 match score', () => {
  const result = calculateRecommendation(
    {
      movieId: 'MOV001',
      title: 'Perfect Match',
      genres: ['Action', 'Sci-Fi'],
      language: 'English',
      rating: 10,
    },
    preferences,
  );

  assert.equal(result.matchScore, 100);
  assert.deepEqual(result.matchedGenres, ['Action', 'Sci-Fi']);
});

test('redistributes the unavailable activity weight when there is no history', () => {
  const result = calculateRecommendation(
    {
      movieId: 'MOV002',
      title: 'One Genre Match',
      genres: ['Action'],
      language: 'English',
      rating: 10,
    },
    preferences,
  );

  assert.equal(result.matchScore, 73.3);
});

test('excludes disliked movies and movies below the minimum rating', () => {
  const disliked = calculateRecommendation(
    {
      movieId: 'MOV003',
      title: 'Disliked',
      genres: ['Action'],
      language: 'English',
      rating: 9,
    },
    preferences,
    [
      {
        movie: {
          movieId: 'MOV003',
          title: 'Disliked',
          genres: ['Action'],
          language: 'English',
          rating: 9,
        },
        weight: 1,
        polarity: -1,
      },
    ],
  );
  const tooLow = calculateRecommendation(
    {
      movieId: 'MOV004',
      title: 'Below Threshold',
      genres: ['Action'],
      language: 'English',
      rating: 6.9,
    },
    preferences,
  );

  assert.equal(disliked, null);
  assert.equal(tooLow, null);
});

test('uses deterministic tie-breaking after scores and ratings', () => {
  const first = {
    movie: { movieId: 'MOV001', title: 'Alpha', rating: 8 },
    matchScore: 80,
  };
  const second = {
    movie: { movieId: 'MOV002', title: 'Beta', rating: 8 },
    matchScore: 80,
  };

  assert.ok(compareRecommendations(first, second) < 0);
});

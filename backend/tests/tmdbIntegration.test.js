import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyApprovedEnrichment,
  planMovieEnrichment,
} from '../services/movieEnrichmentService.js';
import {
  buildTmdbImageUrl,
  createTmdbService,
  selectImageSize,
} from '../services/tmdbService.js';
import {
  matchMovieToTmdb,
  normalizeTmdbTitle,
  tmdbLocaleForLanguage,
} from '../utils/tmdbMatching.js';

const imageConfiguration = {
  images: {
    secure_base_url: 'https://image.tmdb.org/t/p/',
    poster_sizes: ['w92', 'w342', 'w500', 'original'],
    backdrop_sizes: ['w300', 'w780', 'w1280', 'original'],
  },
};

const inception = {
  movieId: 'MOV032',
  title: 'Inception',
  releaseYear: 2010,
  language: 'English',
};

const inceptionMatch = {
  id: 27205,
  title: 'Inception',
  original_title: 'Inception',
  original_language: 'en',
  release_date: '2010-07-15',
  poster_path: '/inception-poster.jpg',
  backdrop_path: '/inception-backdrop.jpg',
};

test('TMDB requests use Bearer authentication and never leak a rejected token', async () => {
  const token = 'private-test-token';
  let requestUrl;
  const tmdb = createTmdbService({
    token,
    fetchImpl: async (url, options) => {
      requestUrl = url;
      assert.equal(options.headers.Authorization, `Bearer ${token}`);
      return {
        ok: false,
        status: 401,
        headers: new Headers(),
      };
    },
    sleep: async () => {},
  });

  await assert.rejects(tmdb.getConfiguration(), (error) => {
    assert.match(error.message, /HTTP 401/);
    assert.equal(error.message.includes(token), false);
    return true;
  });
  assert.equal(new URL(requestUrl).origin, 'https://api.themoviedb.org');
});

test('retries rate limits and transient server errors within the configured bound', async () => {
  let calls = 0;
  let waits = 0;
  const tmdb = createTmdbService({
    token: 'test-token',
    maxAttempts: 3,
    fetchImpl: async () => {
      calls += 1;
      if (calls < 3) {
        return {
          ok: false,
          status: calls === 1 ? 429 : 503,
          headers: new Headers({ 'retry-after': '0' }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ images: {} }) };
    },
    sleep: async () => {
      waits += 1;
    },
  });

  assert.deepEqual(await tmdb.getConfiguration(), { images: {} });
  assert.equal(calls, 3);
  assert.equal(waits, 2);
});

test('stops retrying at the bounded attempt count', async () => {
  let calls = 0;
  const tmdb = createTmdbService({
    token: 'test-token',
    maxAttempts: 10,
    fetchImpl: async () => {
      calls += 1;
      return { ok: false, status: 503, headers: new Headers() };
    },
    sleep: async () => {},
  });

  await assert.rejects(tmdb.getConfiguration(), /HTTP 503/);
  assert.equal(calls, 3);
});

test('builds HTTPS image URLs using supported TMDB image sizes', () => {
  assert.equal(
    buildTmdbImageUrl(
      imageConfiguration,
      '/inception-poster.jpg',
      'poster',
      'w500',
    ),
    'https://image.tmdb.org/t/p/w500/inception-poster.jpg',
  );
  assert.equal(
    buildTmdbImageUrl(
      imageConfiguration,
      '/inception-backdrop.jpg',
      'backdrop',
      'w1280',
    ),
    'https://image.tmdb.org/t/p/w1280/inception-backdrop.jpg',
  );
  assert.equal(selectImageSize(['w92', 'w342', 'original'], 'w500'), 'w342');
  assert.equal(
    buildTmdbImageUrl(imageConfiguration, null, 'poster', 'w500'),
    null,
  );
  assert.throws(
    () =>
      buildTmdbImageUrl(
        { images: { ...imageConfiguration.images, secure_base_url: 'http://insecure.example/' } },
        '/poster.jpg',
        'poster',
        'w500',
      ),
    /HTTPS/,
  );
});

test('normalizes titles and maps supported dataset languages to TMDB locales', () => {
  assert.equal(normalizeTmdbTitle('Amélie & Friends'), 'amelie and friends');
  assert.equal(tmdbLocaleForLanguage('Hindi'), 'hi-IN');
  assert.equal(tmdbLocaleForLanguage('Unsupported'), undefined);
});

test('matches only normalized exact titles with the expected release year', () => {
  const result = matchMovieToTmdb(
    { ...inception, title: '  INCEPTION ' },
    [inceptionMatch, { ...inceptionMatch, id: 8, release_date: '2008-02-01' }],
  );

  assert.equal(result.status, 'matched');
  assert.equal(result.candidate.id, 27205);
  assert.equal(result.matchReason, 'exact-title-and-release-year');
});

test('uses original language to resolve multiple exact matches and otherwise reports ambiguity', () => {
  const candidates = [
    { ...inceptionMatch, id: 27205 },
    { ...inceptionMatch, id: 12345, original_language: 'fr' },
  ];
  const resolved = matchMovieToTmdb(inception, candidates);
  assert.equal(resolved.status, 'matched');
  assert.equal(resolved.candidate.id, 27205);
  assert.equal(
    resolved.matchReason,
    'exact-title-year-and-original-language',
  );

  const ambiguous = matchMovieToTmdb(
    { ...inception, language: 'Unknown' },
    candidates,
  );
  assert.equal(ambiguous.status, 'ambiguous');
  assert.equal(ambiguous.candidates.length, 2);
});

test('does not silently match a title or release year that differs', () => {
  const result = matchMovieToTmdb(inception, [
    {
      ...inceptionMatch,
      id: 27205,
      title: 'Interstellar',
      original_title: 'Interstellar',
    },
    {
      ...inceptionMatch,
      id: 12345,
      title: 'Interstellar',
      original_title: 'Interstellar',
      release_date: '2011-07-15',
    },
  ]);
  assert.equal(result.status, 'unmatched');
  assert.equal(result.candidate, null);
});

test('matches transliterated titles only when TMDB alternative title confirms them', () => {
  const result = matchMovieToTmdb(
    { ...inception, title: 'Dangal', language: 'Hindi', releaseYear: 2016 },
    [
      {
        id: 360814,
        title: 'दंगल',
        original_title: 'दंगल',
        original_language: 'hi',
        release_date: '2016-04-23',
        alternativeTitles: ['Dangal'],
      },
    ],
  );
  assert.equal(result.status, 'matched');
  assert.equal(result.candidate.id, 360814);
});

test('resolves a unique localized title by exact year and original language', () => {
  const result = matchMovieToTmdb(
    { ...inception, title: 'Sholay', language: 'Hindi', releaseYear: 1975 },
    [
      {
        id: 12259,
        title: 'शोले',
        original_title: 'शोले',
        original_language: 'hi',
        release_date: '1975-08-15',
      },
    ],
  );
  assert.equal(result.status, 'matched');
  assert.equal(result.candidate.id, 12259);
  assert.equal(
    result.matchReason,
    'unique-localized-title-year-and-language',
  );
});

test('reports multiple localized year-and-language candidates as ambiguous', () => {
  const result = matchMovieToTmdb(
    { ...inception, title: 'Gully Boy', language: 'Hindi', releaseYear: 2019 },
    [
      {
        id: 582153,
        title: 'गल्ली बॉय: लाइव इन कॉन्सर्ट',
        original_title: 'गल्ली बॉय: लाइव इन कॉन्सर्ट',
        original_language: 'hi',
        release_date: '2019-02-16',
      },
      {
        id: 491625,
        title: 'गल्ली बॉय',
        original_title: 'गल्ली बॉय',
        original_language: 'hi',
        release_date: '2019-02-14',
      },
    ],
  );
  assert.equal(result.status, 'ambiguous');
  assert.equal(result.candidates.length, 2);
});

test('does not claim uniqueness when TMDB search pagination is incomplete', () => {
  const result = matchMovieToTmdb(
    { ...inception, title: 'Sholay', language: 'Hindi', releaseYear: 1975 },
    [
      {
        id: 12259,
        title: 'शोले',
        original_title: 'शोले',
        original_language: 'hi',
        release_date: '1975-08-15',
      },
    ],
    { searchComplete: false },
  );
  assert.equal(result.status, 'ambiguous');
  assert.equal(result.matchReason, 'candidate-search-results-truncated');
});

test('plans poster and backdrop metadata without changing movie fields', async () => {
  const tmdbService = {
    async searchMovies() {
      return { results: [inceptionMatch] };
    },
  };
  const plan = await planMovieEnrichment(inception, {
    tmdbService,
    configuration: imageConfiguration,
  });

  assert.equal(plan.status, 'matched');
  assert.equal(plan.updates.tmdbId, 27205);
  assert.equal(
    plan.updates.posterUrl,
    'https://image.tmdb.org/t/p/w500/inception-poster.jpg',
  );
  assert.equal(
    plan.updates.backdropUrl,
    'https://image.tmdb.org/t/p/w1280/inception-backdrop.jpg',
  );
  assert.equal(Object.hasOwn(plan, 'genres'), false);
});

test('fetches alternate-title evidence for transliterated matching', async () => {
  let alternativeTitleCalls = 0;
  const plan = await planMovieEnrichment(
    { ...inception, title: 'Dangal', language: 'Hindi', releaseYear: 2016 },
    {
      tmdbService: {
        async searchMovies() {
          return {
            results: [
              {
                id: 360814,
                title: 'दंगल',
                original_title: 'दंगल',
                original_language: 'hi',
                release_date: '2016-04-23',
                poster_path: '/dangal-poster.jpg',
                backdrop_path: '/dangal-backdrop.jpg',
              },
            ],
          };
        },
        async getAlternativeTitles(movieId) {
          alternativeTitleCalls += 1;
          assert.equal(movieId, 360814);
          return { titles: [{ title: 'Dangal' }] };
        },
      },
      configuration: imageConfiguration,
    },
  );

  assert.equal(alternativeTitleCalls, 1);
  assert.equal(plan.status, 'matched');
  assert.equal(plan.tmdbId, 360814);
});

test('checks multiple search pages before selecting an exact title and year', async () => {
  const requestedPages = [];
  const plan = await planMovieEnrichment(inception, {
    tmdbService: {
      async searchMovies({ page }) {
        requestedPages.push(page);
        return {
          total_pages: 2,
          results: [
            page === 1
              ? inceptionMatch
              : { ...inceptionMatch, id: 27206, original_language: 'en' },
          ],
        };
      },
      async getAlternativeTitles() {
        return { titles: [] };
      },
    },
    configuration: imageConfiguration,
  });

  assert.deepEqual(requestedPages, [1, 2, 1, 2]);
  assert.equal(plan.status, 'ambiguous');
});

test('preserves valid existing artwork unless refresh is requested', async () => {
  const movie = {
    ...inception,
    tmdbId: 7,
    posterUrl: 'https://image.tmdb.org/t/p/w500/old-poster.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/old-backdrop.jpg',
  };
  const options = {
    tmdbService: {
      async searchMovies() {
        return { results: [inceptionMatch] };
      },
    },
    configuration: imageConfiguration,
  };

  const unchanged = await planMovieEnrichment(movie, options);
  assert.deepEqual(unchanged.updates, {});

  const refreshed = await planMovieEnrichment(movie, {
    ...options,
    refresh: true,
  });
  assert.equal(refreshed.updates.tmdbId, 27205);
  assert.equal(refreshed.updates.posterUrl.endsWith('/inception-poster.jpg'), true);
  assert.equal(
    refreshed.updates.backdropUrl.endsWith('/inception-backdrop.jpg'),
    true,
  );
});

test('applies only allowlisted metadata fields with no upsert', async () => {
  const calls = [];
  const fakeMovieModel = {
    async updateOne(...args) {
      calls.push(args);
      return { matchedCount: 1, modifiedCount: 1 };
    },
  };
  const plans = [
    {
      movieId: 'MOV032',
      status: 'matched',
      updates: {
        tmdbId: 27205,
        posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
        genres: ['Changed'],
        title: 'Changed',
      },
    },
    { movieId: 'MOV099', status: 'unmatched', updates: { tmdbId: 1 } },
  ];

  const results = await applyApprovedEnrichment(plans, fakeMovieModel);

  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0][0], { movieId: 'MOV032' });
  assert.deepEqual(calls[0][1].$set, {
    tmdbId: 27205,
    posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
  });
  assert.deepEqual(calls[0][2], { runValidators: true });
  assert.equal(Object.hasOwn(calls[0][2], 'upsert'), false);
  assert.equal(results[0].matchedCount, 1);
});

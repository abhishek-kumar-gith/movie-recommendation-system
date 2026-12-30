import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import test, { after, before, afterEach } from 'node:test';
import Movie from '../models/Movie.js';
import User from '../models/User.js';
import UserInteraction from '../models/UserInteraction.js';
import WatchlistEntry from '../models/WatchlistEntry.js';

const TEST_ORIGIN = 'http://localhost:5173';
const testMovies = [
  ['MOV001', 'Action One', ['Action'], 8.2, 'English', 2010],
  ['MOV002', 'Sci-Fi One', ['Sci-Fi'], 9.2, 'English', 2020],
  ['MOV003', 'Action in Space', ['Action', 'Sci-Fi'], 8.8, 'English', 2019],
  ['MOV004', 'Comedy One', ['Comedy'], 9.5, 'Hindi', 2021],
  ['MOV005', 'Drama One', ['Drama'], 9, 'Hindi', 2018],
  ['MOV006', 'Comedy Drama', ['Comedy', 'Drama'], 8.9, 'Hindi', 2017],
  ['MOV007', 'Action Hindi', ['Action'], 9.7, 'Hindi', 2022],
  ['MOV008', 'Comedy English', ['Comedy'], 9.9, 'English', 2023],
];

let mongoServer;
let server;
let baseUrl;
let app;

function extractCookie(headers, name) {
  const setCookies = headers.getSetCookie?.() ?? [headers.get('set-cookie') ?? ''];
  const line = setCookies.find((cookie) => cookie.startsWith(`${name}=`));
  return line ? line.split(';', 1)[0] : null;
}

function updateCookieJar(jar, headers) {
  for (const name of ['mrs_session', 'mrs_csrf']) {
    const cookie = extractCookie(headers, name);
    if (cookie === null) continue;
    const value = cookie.slice(name.length + 1);
    if (value) jar[name] = cookie;
    else delete jar[name];
  }
}

async function request(path, { jar, method = 'GET', body, csrf = true } = {}) {
  const headers = { origin: TEST_ORIGIN };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (jar && Object.keys(jar).length) {
    headers.cookie = Object.values(jar).join('; ');
  }
  if (
    csrf &&
    jar?.mrs_csrf &&
    !['GET', 'HEAD', 'OPTIONS'].includes(method)
  ) {
    headers['x-csrf-token'] = jar.mrs_csrf.slice('mrs_csrf='.length);
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  updateCookieJar(jar ?? {}, response.headers);
  const text = await response.text();
  return {
    response,
    body: text ? JSON.parse(text) : null,
  };
}

async function createCookieJar() {
  const jar = {};
  const { response, body } = await request('/api/auth/csrf', { jar });
  assert.equal(response.status, 200);
  assert.equal(typeof body.data.csrfToken, 'string');
  assert.ok(jar.mrs_csrf);
  return jar;
}

async function registerAccount(email, name = 'Test Viewer', jar) {
  const cookieJar = jar ?? (await createCookieJar());
  const result = await request('/api/auth/register', {
    jar: cookieJar,
    method: 'POST',
    body: { name, email, password: 'SamplePass123' },
  });
  return { ...result, jar: cookieJar };
}

async function savePreferences(jar, preferences) {
  return request('/api/users/preferences', {
    jar,
    method: 'PUT',
    body: preferences,
  });
}

async function getRecommendations(jar, limit = 20) {
  return request(`/api/recommendations/personalized?limit=${limit}`, { jar });
}

before(async () => {
  process.env.JWT_SECRET = randomBytes(48).toString('base64url');
  process.env.CLIENT_URL = TEST_ORIGIN;
  process.env.CLIENT_URLS = TEST_ORIGIN;
  process.env.COOKIE_SAME_SITE = 'lax';
  process.env.COOKIE_SECURE = 'false';
  process.env.NODE_ENV = 'test';

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri(), {
    dbName: 'movie_recommendation',
  });
  await Promise.all([Movie.init(), User.init(), UserInteraction.init(), WatchlistEntry.init()]);
  await Movie.insertMany(
    testMovies.map(([movieId, title, genres, rating, language, releaseYear]) => ({
      movieId,
      title,
      genres,
      rating,
      language,
      releaseYear,
      duration: 100,
      description: 'Isolated integration-test movie.',
      posterUrl: null,
    })),
  );

  ({ default: app } = await import('../src/app.js'));
  server = app.listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    UserInteraction.deleteMany({}),
    WatchlistEntry.deleteMany({}),
  ]);
});

after(async () => {
  if (server) {
    server.close();
    await once(server, 'close');
  }
  await mongoose.disconnect();
  await mongoServer?.stop();
});

test('requires CSRF for writes and authentication for private endpoints', async () => {
  const missingCsrf = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'No CSRF', email: 'no-csrf@example.test', password: 'SamplePass123' },
    csrf: false,
  });
  const privateData = await request('/api/users/preferences');

  assert.equal(missingCsrf.response.status, 403);
  assert.equal(privateData.response.status, 401);
});

test('registers normalized accounts with bcrypt hashes and HttpOnly session cookies', async () => {
  const { response, body, jar } = await registerAccount(
    '  Movie.Viewer@Example.Test ',
    'Movie Viewer',
  );
  const userRecord = await User.findOne({ email: 'movie.viewer@example.test' })
    .select('+passwordHash')
    .exec();
  const sessionCookie = extractCookie(response.headers, 'mrs_session');

  assert.equal(response.status, 201);
  assert.equal(body.data.user.email, 'movie.viewer@example.test');
  assert.equal(body.data.user.onboardingCompleted, false);
  assert.equal('passwordHash' in body.data.user, false);
  assert.notEqual(userRecord.passwordHash, 'SamplePass123');
  assert.ok(sessionCookie);
  assert.match(response.headers.getSetCookie().join(';'), /mrs_session=.*HttpOnly/i);
  assert.ok(jar.mrs_session);
});

test('rejects invalid and duplicate registration input and does not persist when secret is missing', async () => {
  const jar = await createCookieJar();
  const first = await registerAccount('duplicate@example.test', 'First', jar);
  const duplicate = await registerAccount('DUPLICATE@example.test', 'Second', jar);
  const invalidPassword = await request('/api/auth/register', {
    jar: await createCookieJar(),
    method: 'POST',
    body: { name: 'Invalid', email: 'invalid@example.test', password: 'short' },
  });

  assert.equal(first.response.status, 201);
  assert.equal(duplicate.response.status, 409);
  assert.equal(invalidPassword.response.status, 400);

  const secret = process.env.JWT_SECRET;
  delete process.env.JWT_SECRET;
  try {
    const unavailable = await request('/api/auth/register', {
      jar: await createCookieJar(),
      method: 'POST',
      body: { name: 'No Secret', email: 'no-secret@example.test', password: 'SamplePass123' },
    });
    assert.equal(unavailable.response.status, 503);
    assert.equal(await User.countDocuments({ email: 'no-secret@example.test' }), 0);
  } finally {
    process.env.JWT_SECRET = secret;
  }
});

test('logs in, returns the current user without hashes, and clears its cookie on logout', async () => {
  const registered = await registerAccount('login@example.test');
  const loginJar = await createCookieJar();
  const login = await request('/api/auth/login', {
    jar: loginJar,
    method: 'POST',
    body: { email: 'LOGIN@example.test', password: 'SamplePass123' },
  });
  const current = await request('/api/auth/me', { jar: loginJar });
  const wrongPassword = await request('/api/auth/login', {
    jar: await createCookieJar(),
    method: 'POST',
    body: { email: 'login@example.test', password: 'WrongPass123' },
  });
  const logout = await request('/api/auth/logout', {
    jar: loginJar,
    method: 'POST',
  });
  const afterLogout = await request('/api/auth/me', { jar: loginJar });

  assert.equal(registered.response.status, 201);
  assert.equal(login.response.status, 200);
  assert.equal(current.body.data.user.email, 'login@example.test');
  assert.equal('passwordHash' in current.body.data.user, false);
  assert.equal(wrongPassword.response.status, 401);
  assert.equal(logout.response.status, 200);
  assert.equal(afterLogout.response.status, 401);
});

test('validates dynamically available preferences and isolates user preference data', async () => {
  const userA = await registerAccount('action@example.test');
  const userB = await registerAccount('comedy@example.test');
  const preferencesA = await savePreferences(userA.jar, {
    favoriteGenres: ['Action', 'Sci-Fi'],
    preferredLanguages: ['English'],
    minimumRating: 7,
  });
  const preferencesB = await savePreferences(userB.jar, {
    favoriteGenres: ['Comedy', 'Drama'],
    preferredLanguages: ['Hindi'],
    minimumRating: 8,
  });
  const invalid = await savePreferences(userA.jar, {
    favoriteGenres: ['Klingon'],
    preferredLanguages: ['English'],
    minimumRating: 7,
  });
  const readA = await request('/api/users/preferences?userId=ignored', {
    jar: userA.jar,
  });
  const readB = await request('/api/users/preferences', { jar: userB.jar });

  assert.equal(preferencesA.response.status, 200);
  assert.equal(preferencesA.body.data.onboardingCompleted, true);
  assert.equal(preferencesB.response.status, 200);
  assert.equal(invalid.response.status, 400);
  assert.deepEqual(readA.body.data.preferences.favoriteGenres, ['Action', 'Sci-Fi']);
  assert.deepEqual(readB.body.data.preferences.favoriteGenres, ['Comedy', 'Drama']);
});

test('keeps watchlists independent and repeated detail views idempotent', async () => {
  const userA = await registerAccount('watchlist-a@example.test');
  const userB = await registerAccount('watchlist-b@example.test');
  const addFirst = await request('/api/users/watchlist/MOV001', {
    jar: userA.jar,
    method: 'PUT',
    body: { userId: 'attempted-other-user' },
  });
  await request('/api/users/watchlist/MOV001', {
    jar: userA.jar,
    method: 'PUT',
    body: {},
  });
  const listA = await request('/api/users/watchlist', { jar: userA.jar });
  const listB = await request('/api/users/watchlist', { jar: userB.jar });

  await request('/api/users/activity/MOV002/view', {
    jar: userA.jar,
    method: 'POST',
  });
  await request('/api/users/activity/MOV002/view', {
    jar: userA.jar,
    method: 'POST',
  });
  const activity = await request('/api/users/activity', { jar: userA.jar });
  const storedViewCount = await UserInteraction.countDocuments({
    userId: userA.body.data.user.id,
    movieId: 'MOV002',
  });

  assert.equal(addFirst.response.status, 200);
  assert.equal(listA.body.data.length, 1);
  assert.equal(listA.body.data[0].movie.movieId, 'MOV001');
  assert.deepEqual(listB.body.data, []);
  assert.equal(storedViewCount, 1);
  assert.equal(activity.body.data.recentlyViewed.length, 1);
});

test('validates movie IDs and rejects unknown movies before storing user activity', async () => {
  const user = await registerAccount('invalid-movie@example.test');
  const invalidId = await request('/api/users/watchlist/not-a-movie', {
    jar: user.jar,
    method: 'PUT',
  });
  const missingMovie = await request('/api/users/watchlist/MOV999999', {
    jar: user.jar,
    method: 'PUT',
  });
  const invalidAction = await request('/api/users/interactions/MOV001', {
    jar: user.jar,
    method: 'PUT',
    body: { action: 'watch' },
  });
  const storedEntries = await WatchlistEntry.countDocuments({ userId: user.body.data.user.id });

  assert.equal(invalidId.response.status, 400);
  assert.equal(missingMovie.response.status, 404);
  assert.equal(invalidAction.response.status, 400);
  assert.equal(storedEntries, 0);
});

test('clears detail-view history without removing reactions', async () => {
  const user = await registerAccount('clear-history@example.test');
  await request('/api/users/activity/MOV001/view', {
    jar: user.jar,
    method: 'POST',
  });
  await request('/api/users/interactions/MOV001', {
    jar: user.jar,
    method: 'PUT',
    body: { action: 'like' },
  });
  const cleared = await request('/api/users/activity/views', {
    jar: user.jar,
    method: 'DELETE',
  });
  const activity = await request('/api/users/activity', { jar: user.jar });

  assert.equal(cleared.response.status, 200);
  assert.equal(activity.body.data.recentlyViewed.length, 0);
  assert.equal(activity.body.data.interactions.length, 1);
  assert.equal(activity.body.data.interactions[0].action, 'like');
});

test('isolates rankings, reacts to preferences and activity, and excludes dislikes', async () => {
  const userA = await registerAccount('recommend-a@example.test');
  const userB = await registerAccount('recommend-b@example.test');
  await savePreferences(userA.jar, {
    favoriteGenres: ['Action', 'Sci-Fi'],
    preferredLanguages: ['English'],
    minimumRating: 7,
  });
  await savePreferences(userB.jar, {
    favoriteGenres: ['Comedy', 'Drama'],
    preferredLanguages: ['Hindi'],
    minimumRating: 8,
  });

  const initialA = await getRecommendations(userA.jar);
  const initialB = await getRecommendations(userB.jar);
  const originalBIds = initialB.body.data.map((item) => item.movie.movieId);
  const comedyScoreBefore = initialA.body.data.find(
    (item) => item.movie.movieId === 'MOV004',
  ).matchScore;

  await request('/api/users/interactions/MOV004', {
    jar: userA.jar,
    method: 'PUT',
    body: { action: 'like' },
  });
  await request('/api/users/interactions/MOV003', {
    jar: userA.jar,
    method: 'PUT',
    body: { action: 'dislike' },
  });
  const afterActivity = await getRecommendations(userA.jar);
  const comedyScoreAfter = afterActivity.body.data.find(
    (item) => item.movie.movieId === 'MOV004',
  ).matchScore;

  await savePreferences(userA.jar, {
    favoriteGenres: ['Comedy'],
    preferredLanguages: ['Hindi'],
    minimumRating: 7,
  });
  const updatedA = await getRecommendations(userA.jar);
  const unchangedB = await getRecommendations(userB.jar);

  assert.equal(initialA.response.status, 200);
  assert.equal(initialB.response.status, 200);
  assert.notEqual(initialA.body.data[0].movie.movieId, initialB.body.data[0].movie.movieId);
  assert.ok(comedyScoreAfter > comedyScoreBefore);
  assert.equal(afterActivity.body.data.some((item) => item.movie.movieId === 'MOV003'), false);
  assert.ok(['MOV004', 'MOV006'].includes(updatedA.body.data[0].movie.movieId));
  assert.deepEqual(unchangedB.body.data.map((item) => item.movie.movieId), originalBIds);
});

test('supports cold-start fallback, minimum-rating empty results, and POST recommendations', async () => {
  const user = await registerAccount('cold-start@example.test');
  const fallback = await getRecommendations(user.jar, 5);
  const preferences = await savePreferences(user.jar, {
    favoriteGenres: [],
    preferredLanguages: [],
    minimumRating: 10,
  });
  const noMatches = await getRecommendations(user.jar, 5);
  const post = await request('/api/recommendations', {
    jar: user.jar,
    method: 'POST',
    body: { limit: 3 },
  });
  const invalidPost = await request('/api/recommendations', {
    jar: user.jar,
    method: 'POST',
    body: { userId: 'ignored', limit: 3 },
  });

  assert.equal(fallback.body.fallback, true);
  assert.equal(fallback.body.data[0].movie.movieId, 'MOV008');
  assert.equal(preferences.response.status, 200);
  assert.deepEqual(noMatches.body.data, []);
  assert.equal(noMatches.body.adjustPreferences, true);
  assert.equal(post.response.status, 200);
  assert.equal(post.body.data.length, 0);
  assert.equal(invalidPost.response.status, 400);
});

test('returns similar movies without the selected movie and preserves movie details', async () => {
  const similar = await request('/api/movies/MOV001/similar');
  const details = await request('/api/movies/MOV001');
  const missing = await request('/api/movies/MOV999999/similar');

  assert.equal(similar.response.status, 200);
  assert.equal(similar.body.sourceMovieId, 'MOV001');
  assert.ok(similar.body.data.length > 0);
  assert.equal(similar.body.data.some((item) => item.movie.movieId === 'MOV001'), false);
  assert.equal(details.response.status, 200);
  assert.equal(details.body.data.movieId, 'MOV001');
  assert.equal(missing.response.status, 404);
});

test('preserves guest movie search, filters, and health behavior on the isolated database', async () => {
  const health = await request('/api/health');
  const search = await request('/api/movies?search=action');
  const filtered = await request('/api/movies?genre=Action&limit=3');
  const invalid = await request('/api/movies?page=0');

  assert.equal(health.response.status, 200);
  assert.equal(health.body.database.status, 'connected');
  assert.equal(search.response.status, 200);
  assert.ok(search.body.data.every((movie) => movie.title.toLowerCase().includes('action')));
  assert.equal(filtered.response.status, 200);
  assert.ok(filtered.body.data.every((movie) => movie.genres.includes('Action')));
  assert.equal(invalid.response.status, 400);
});

test('limits repeated failed authentication attempts', async () => {
  const jar = await createCookieJar();
  const statuses = [];
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const result = await request('/api/auth/login', {
      jar,
      method: 'POST',
      body: {
        email: `missing-${attempt}@example.test`,
        password: 'SamplePass123',
      },
    });
    statuses.push(result.response.status);
    if (result.response.status === 429) break;
  }

  assert.ok(statuses.includes(429));
});

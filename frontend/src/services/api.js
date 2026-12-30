import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  timeout: 10000,
  withCredentials: true,
  withXSRFToken: true,
  xsrfCookieName: 'mrs_csrf',
  xsrfHeaderName: 'x-csrf-token',
});

function getErrorMessage(error) {
  return (
    error.response?.data?.message ||
    (error.code === 'ERR_NETWORK'
      ? 'Could not connect to the movie service. Check that the backend is running.'
      : error.message)
  );
}

async function ensureCsrfToken() {
  try {
    await api.get('/api/auth/csrf');
  } catch (error) {
    throw new Error(getErrorMessage(error), { cause: error });
  }
}

async function request(method, path, options = {}) {
  if (!['get', 'head', 'options'].includes(method.toLowerCase())) {
    await ensureCsrfToken();
  }
  try {
    const response = await api.request({ method, url: path, ...options });
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error), { cause: error });
  }
}

function requireSuccess(response, expectedShape = () => true) {
  if (response?.success !== true || !expectedShape(response)) {
    throw new Error(response?.message || 'The movie service returned an invalid response.');
  }
  return response;
}

export async function getHealthStatus(signal) {
  return request('get', '/api/health', { signal });
}

export async function getMovies(params = {}, signal) {
  const response = await request('get', '/api/movies', { params, signal });
  requireSuccess(response, (body) => Array.isArray(body.data) && Boolean(body.pagination));
  return { movies: response.data, pagination: response.pagination };
}

export async function getMovie(movieId, signal) {
  const response = await request(
    'get',
    `/api/movies/${encodeURIComponent(movieId)}`,
    { signal },
  );
  requireSuccess(response, (body) => Boolean(body.data?.movieId));
  return response.data;
}

export async function getSimilarMovies(movieId, signal) {
  const response = await request(
    'get',
    `/api/movies/${encodeURIComponent(movieId)}/similar`,
    { signal },
  );
  requireSuccess(response, (body) => Array.isArray(body.data));
  return response.data;
}

export async function getGenres(signal) {
  const response = await request('get', '/api/movies/genres', { signal });
  requireSuccess(response, (body) => Array.isArray(body.data));
  return response.data;
}

export async function getFilterOptions(signal) {
  const response = await request('get', '/api/movies/filters', { signal });
  requireSuccess(response, (body) => Boolean(body.data?.genres));
  return response.data;
}

export async function getCurrentUser(signal) {
  const response = await request('get', '/api/auth/me', { signal });
  requireSuccess(response, (body) => Boolean(body.data?.user?.id));
  return response.data.user;
}

export async function registerUser(details) {
  const response = await request('post', '/api/auth/register', { data: details });
  requireSuccess(response, (body) => Boolean(body.data?.user?.id));
  return response.data.user;
}

export async function loginUser(credentials) {
  const response = await request('post', '/api/auth/login', { data: credentials });
  requireSuccess(response, (body) => Boolean(body.data?.user?.id));
  return response.data.user;
}

export async function logoutUser() {
  const response = await request('post', '/api/auth/logout');
  requireSuccess(response);
  return true;
}

export async function getPreferences(signal) {
  const response = await request('get', '/api/users/preferences', { signal });
  requireSuccess(response, (body) => Boolean(body.data?.preferences));
  return response.data;
}

export async function updatePreferences(preferences) {
  const response = await request('put', '/api/users/preferences', { data: preferences });
  requireSuccess(response, (body) => Boolean(body.data?.preferences));
  return response.data;
}

export async function getActivity(signal) {
  const response = await request('get', '/api/users/activity', { signal });
  requireSuccess(response, (body) => Boolean(body.data?.interactions));
  return response.data;
}

export async function recordMovieView(movieId, signal) {
  const response = await request(
    'post',
    `/api/users/activity/${encodeURIComponent(movieId)}/view`,
    { signal },
  );
  requireSuccess(response);
  return response.data;
}

export async function clearBrowsingHistory() {
  const response = await request('delete', '/api/users/activity/views');
  requireSuccess(response);
  return response.data;
}

export async function setMovieInteraction(movieId, action) {
  const response = await request(
    'put',
    `/api/users/interactions/${encodeURIComponent(movieId)}`,
    { data: { action } },
  );
  requireSuccess(response);
  return response.data;
}

export async function getWatchlist(signal) {
  const response = await request('get', '/api/users/watchlist', { signal });
  requireSuccess(response, (body) => Array.isArray(body.data));
  return response.data;
}

export async function addToWatchlist(movieId) {
  const response = await request(
    'put',
    `/api/users/watchlist/${encodeURIComponent(movieId)}`,
  );
  requireSuccess(response);
  return response.data;
}

export async function removeFromWatchlist(movieId) {
  const response = await request(
    'delete',
    `/api/users/watchlist/${encodeURIComponent(movieId)}`,
  );
  requireSuccess(response);
  return response.data;
}

export async function getPersonalizedRecommendations(limit = 12, signal) {
  const response = await request(
    'get',
    '/api/recommendations/personalized',
    { params: { limit }, signal },
  );
  requireSuccess(response, (body) => Array.isArray(body.data));
  return response;
}

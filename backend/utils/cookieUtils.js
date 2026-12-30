import { randomBytes } from 'node:crypto';
import { HttpError } from './httpError.js';

export const AUTH_COOKIE_NAME = 'mrs_session';
export const CSRF_COOKIE_NAME = 'mrs_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';
export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export function getCookieOptions({ httpOnly, maxAge } = {}) {
  const sameSite = (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase();
  if (!['lax', 'strict', 'none'].includes(sameSite)) {
    throw new HttpError(503, 'Authentication cookie configuration is invalid.');
  }

  const secure =
    process.env.COOKIE_SECURE === 'true' ||
    process.env.NODE_ENV === 'production' ||
    sameSite === 'none';
  const domain = process.env.COOKIE_DOMAIN?.trim();

  return {
    httpOnly: Boolean(httpOnly),
    secure,
    sameSite,
    path: '/',
    ...(domain ? { domain } : {}),
    ...(maxAge ? { maxAge } : {}),
  };
}

export function createCsrfToken() {
  return randomBytes(32).toString('hex');
}

export function getCookieValue(request, name) {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(';')) {
    const separatorIndex = part.indexOf('=');
    if (separatorIndex < 0 || part.slice(0, separatorIndex).trim() !== name) {
      continue;
    }

    try {
      return decodeURIComponent(part.slice(separatorIndex + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

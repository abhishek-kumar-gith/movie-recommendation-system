import {
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  getCookieValue,
} from '../utils/cookieUtils.js';
import { HttpError } from '../utils/httpError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function configuredOrigins() {
  return new Set(
    [process.env.CLIENT_URL, ...(process.env.CLIENT_URLS ?? '').split(',')]
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
}

export function csrfProtection(request, _response, next) {
  if (!request.path.startsWith('/api/') || SAFE_METHODS.has(request.method)) {
    next();
    return;
  }

  const origin = request.get('origin');
  if (origin && !configuredOrigins().has(origin)) {
    next(new HttpError(403, 'Request origin is not allowed.'));
    return;
  }

  const cookieToken = getCookieValue(request, CSRF_COOKIE_NAME);
  const headerToken = request.get(CSRF_HEADER_NAME);
  if (
    !cookieToken ||
    typeof headerToken !== 'string' ||
    cookieToken.length !== headerToken.length ||
    !/^[a-f0-9]{64}$/i.test(cookieToken) ||
    cookieToken !== headerToken
  ) {
    next(new HttpError(403, 'A valid CSRF token is required.'));
    return;
  }
  next();
}

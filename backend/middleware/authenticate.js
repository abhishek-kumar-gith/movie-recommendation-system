import User from '../models/User.js';
import {
  AUTH_COOKIE_NAME,
  getCookieValue,
} from '../utils/cookieUtils.js';
import { verifySessionToken, toPublicUser } from '../utils/authUtils.js';
import { HttpError } from '../utils/httpError.js';

export function createAuthenticate({ UserModel = User } = {}) {
  return async function authenticate(request, _response, next) {
    const token = getCookieValue(request, AUTH_COOKIE_NAME);
    if (!token) {
      next(new HttpError(401, 'Authentication is required.'));
      return;
    }

    let payload;
    try {
      payload = verifySessionToken(token);
    } catch (error) {
      if (error instanceof HttpError) {
        next(error);
        return;
      }
      next(new HttpError(401, 'Your session is invalid or has expired.'));
      return;
    }

    try {
      const user = await UserModel.findById(payload.sub).exec();
      if (!user) {
        next(new HttpError(401, 'Your account is no longer available.'));
        return;
      }
      request.user = toPublicUser(user);
      request.userId = String(user._id);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const authenticate = createAuthenticate();

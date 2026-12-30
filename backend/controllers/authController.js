import {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  createCsrfToken as makeCsrfToken,
  getCookieOptions,
  SESSION_DURATION_MS,
} from '../utils/cookieUtils.js';
import { HttpError } from '../utils/httpError.js';

export function createAuthController(authService) {
  return {
    getCsrfToken(_request, response, next) {
      try {
        const token = makeCsrfToken();
        response.set('Cache-Control', 'no-store');
        response.cookie(CSRF_COOKIE_NAME, token, getCookieOptions());
        response.status(200).json({
          success: true,
          message: 'CSRF token issued successfully.',
          data: { csrfToken: token },
        });
      } catch (error) {
        next(error);
      }
    },

    async register(request, response, next) {
      try {
        const result = await authService.register(request.body);
        response.set('Cache-Control', 'no-store');
        response.cookie(
          AUTH_COOKIE_NAME,
          result.token,
          getCookieOptions({ httpOnly: true, maxAge: SESSION_DURATION_MS }),
        );
        response.status(201).json({
          success: true,
          message: 'Account created successfully.',
          data: { user: result.user },
        });
      } catch (error) {
        next(error);
      }
    },

    async login(request, response, next) {
      try {
        const result = await authService.login(request.body);
        response.set('Cache-Control', 'no-store');
        response.cookie(
          AUTH_COOKIE_NAME,
          result.token,
          getCookieOptions({ httpOnly: true, maxAge: SESSION_DURATION_MS }),
        );
        response.status(200).json({
          success: true,
          message: 'Signed in successfully.',
          data: { user: result.user },
        });
      } catch (error) {
        next(error);
      }
    },

    logout(request, response, next) {
      try {
        response.set('Cache-Control', 'no-store');
        response.clearCookie(AUTH_COOKIE_NAME, getCookieOptions({ httpOnly: true }));
        response.clearCookie(CSRF_COOKIE_NAME, getCookieOptions());
        response.status(200).json({
          success: true,
          message: 'Signed out successfully.',
          data: null,
        });
      } catch (error) {
        next(error);
      }
    },

    async getCurrentUser(request, response, next) {
      try {
        const user = await authService.getUserById(request.userId);
        if (!user) {
          throw new HttpError(401, 'Your account is no longer available.');
        }
        response.status(200).json({
          success: true,
          message: 'Current user fetched successfully.',
          data: { user },
        });
      } catch (error) {
        next(error);
      }
    },
  };
}

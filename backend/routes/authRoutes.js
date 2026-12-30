import { Router } from 'express';
import User from '../models/User.js';
import { createAuthController } from '../controllers/authController.js';
import { authRateLimiter } from '../middleware/authRateLimiter.js';
import { createAuthenticate } from '../middleware/authenticate.js';
import { createAuthService } from '../services/authService.js';

export function createAuthRoutes({ UserModel = User, limiter = authRateLimiter } = {}) {
  const router = Router();
  const controller = createAuthController(createAuthService(UserModel));
  const authenticate = createAuthenticate({ UserModel });

  router.get('/csrf', controller.getCsrfToken);
  router.post('/register', limiter, controller.register);
  router.post('/login', limiter, controller.login);
  router.post('/logout', controller.logout);
  router.get('/me', authenticate, controller.getCurrentUser);

  return router;
}

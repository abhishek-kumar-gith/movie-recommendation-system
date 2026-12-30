import { Router } from 'express';
import Movie from '../models/Movie.js';
import User from '../models/User.js';
import UserInteraction from '../models/UserInteraction.js';
import WatchlistEntry from '../models/WatchlistEntry.js';
import { createUserController } from '../controllers/userController.js';
import { createAuthenticate } from '../middleware/authenticate.js';
import { createUserService } from '../services/userService.js';

export function createUserRoutes({
  UserModel = User,
  MovieModel = Movie,
  InteractionModel = UserInteraction,
  WatchlistModel = WatchlistEntry,
} = {}) {
  const router = Router();
  const controller = createUserController(
    createUserService({ UserModel, MovieModel, InteractionModel, WatchlistModel }),
  );
  const authenticate = createAuthenticate({ UserModel });

  router.use(authenticate);
  router.get('/preferences', controller.getPreferences);
  router.put('/preferences', controller.updatePreferences);
  router.get('/activity', controller.getActivity);
  router.delete('/activity/views', controller.clearBrowsingHistory);
  router.post('/activity/:movieId/view', controller.recordView);
  router.put('/interactions/:movieId', controller.setInteraction);
  router.delete('/interactions/:movieId', (request, response, next) => {
    request.body = { action: 'none' };
    next();
  }, controller.setInteraction);
  router.get('/watchlist', controller.getWatchlist);
  router.put('/watchlist/:movieId', controller.addToWatchlist);
  router.delete('/watchlist/:movieId', controller.removeFromWatchlist);

  return router;
}

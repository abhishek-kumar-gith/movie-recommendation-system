import { Router } from 'express';
import Movie from '../models/Movie.js';
import User from '../models/User.js';
import UserInteraction from '../models/UserInteraction.js';
import WatchlistEntry from '../models/WatchlistEntry.js';
import { createRecommendationController } from '../controllers/recommendationController.js';
import { createAuthenticate } from '../middleware/authenticate.js';
import { createRecommendationService } from '../services/recommendationService.js';

export function createRecommendationRoutes({
  UserModel = User,
  MovieModel = Movie,
  InteractionModel = UserInteraction,
  WatchlistModel = WatchlistEntry,
} = {}) {
  const router = Router();
  const controller = createRecommendationController(
    createRecommendationService({
      UserModel,
      MovieModel,
      InteractionModel,
      WatchlistModel,
    }),
  );

  router.use(createAuthenticate({ UserModel }));
  router.get('/personalized', controller.getPersonalized);
  router.post('/', controller.createPersonalized);
  return router;
}

import { Router } from 'express';
import Movie from '../models/Movie.js';
import { createSimilarMovieController } from '../controllers/similarMovieController.js';
import { createMovieService } from '../services/movieService.js';
import { createSimilarMovieService } from '../services/similarMovieService.js';
import { createMovieController } from '../controllers/movieController.js';

export function createMovieRoutes({ MovieModel = Movie } = {}) {
  const router = Router();
  const controller = createMovieController(createMovieService(MovieModel));
  const similarMovieController = createSimilarMovieController(
    createSimilarMovieService(MovieModel),
  );

  router.get('/genres', controller.getGenres);
  router.get('/filters', controller.getFilterOptions);
  router.get('/', controller.getMovies);
  router.get('/:id/similar', similarMovieController.getSimilarMovies);
  // Register future static paths above this parameter route.
  router.get('/:id', controller.getMovieById);

  return router;
}

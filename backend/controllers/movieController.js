import { parseMovieListQuery } from '../utils/searchUtils.js';

export function createMovieController(movieService) {
  return {
    async getGenres(_request, response, next) {
      try {
        const data = await movieService.getGenres();
        response.status(200).json({
          success: true,
          message: 'Genres fetched successfully',
          data,
          totalGenres: data.length,
        });
      } catch (error) {
        next(error);
      }
    },

    async getFilterOptions(_request, response, next) {
      try {
        const data = await movieService.getFilterOptions();
        response.status(200).json({
          success: true,
          message: 'Filter options fetched successfully',
          data,
        });
      } catch (error) {
        next(error);
      }
    },

    async getMovies(request, response, next) {
      try {
        const query = parseMovieListQuery(request.query);
        const result = await movieService.getMovies(query);
        response.status(200).json({
          success: true,
          message: 'Movies fetched successfully',
          data: result.data,
          pagination: result.pagination,
        });
      } catch (error) {
        next(error);
      }
    },

    async getMovieById(request, response, next) {
      try {
        const movie = await movieService.getMovieById(request.params.id);
        if (!movie) {
          response.status(404).json({
            success: false,
            message: 'Movie not found',
          });
          return;
        }

        response.status(200).json({
          success: true,
          message: 'Movie fetched successfully',
          data: movie,
        });
      } catch (error) {
        next(error);
      }
    },
  };
}

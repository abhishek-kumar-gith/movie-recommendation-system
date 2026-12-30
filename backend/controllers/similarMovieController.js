export function createSimilarMovieController(similarMovieService) {
  return {
    async getSimilarMovies(request, response, next) {
      try {
        const result = await similarMovieService.getSimilarMovies(
          request.params.id,
          request.query.limit,
        );
        response.status(200).json({
          success: true,
          message: 'Similar movies fetched successfully.',
          data: result.data,
          sourceMovieId: result.sourceMovie.movieId,
        });
      } catch (error) {
        next(error);
      }
    },
  };
}

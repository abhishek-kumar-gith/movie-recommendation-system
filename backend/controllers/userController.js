export function createUserController(userService) {
  return {
    async getPreferences(request, response, next) {
      try {
        const data = await userService.getPreferences(request.userId);
        response.status(200).json({
          success: true,
          message: 'Preferences fetched successfully.',
          data,
        });
      } catch (error) {
        next(error);
      }
    },

    async updatePreferences(request, response, next) {
      try {
        const user = await userService.updatePreferences(request.userId, request.body);
        response.status(200).json({
          success: true,
          message: 'Preferences updated successfully.',
          data: {
            preferences: user.preferences,
            onboardingCompleted: user.onboardingCompleted,
          },
        });
      } catch (error) {
        next(error);
      }
    },

    async getActivity(request, response, next) {
      try {
        const data = await userService.getActivity(request.userId);
        response.status(200).json({
          success: true,
          message: 'Movie activity fetched successfully.',
          data,
        });
      } catch (error) {
        next(error);
      }
    },

    async recordView(request, response, next) {
      try {
        const data = await userService.recordView(request.userId, request.params.movieId);
        response.status(200).json({
          success: true,
          message: 'Movie detail view recorded.',
          data,
        });
      } catch (error) {
        next(error);
      }
    },

    async clearBrowsingHistory(request, response, next) {
      try {
        const data = await userService.clearBrowsingHistory(request.userId);
        response.status(200).json({
          success: true,
          message: 'Browsing history cleared.',
          data,
        });
      } catch (error) {
        next(error);
      }
    },

    async setInteraction(request, response, next) {
      try {
        const data = await userService.setInteraction(
          request.userId,
          request.params.movieId,
          request.body,
        );
        response.status(200).json({
          success: true,
          message: 'Movie interaction updated.',
          data,
        });
      } catch (error) {
        next(error);
      }
    },

    async getWatchlist(request, response, next) {
      try {
        const data = await userService.getWatchlist(request.userId);
        response.status(200).json({
          success: true,
          message: 'Watchlist fetched successfully.',
          data,
        });
      } catch (error) {
        next(error);
      }
    },

    async addToWatchlist(request, response, next) {
      try {
        const data = await userService.addToWatchlist(
          request.userId,
          request.params.movieId,
        );
        response.status(200).json({
          success: true,
          message: 'Movie saved to watchlist.',
          data,
        });
      } catch (error) {
        next(error);
      }
    },

    async removeFromWatchlist(request, response, next) {
      try {
        const data = await userService.removeFromWatchlist(
          request.userId,
          request.params.movieId,
        );
        response.status(200).json({
          success: true,
          message: 'Movie removed from watchlist.',
          data,
        });
      } catch (error) {
        next(error);
      }
    },
  };
}

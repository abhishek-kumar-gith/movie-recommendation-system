import { HttpError } from '../utils/httpError.js';

function parsePostLimit(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'A JSON request body is required.');
  }
  if (Object.keys(body).some((key) => key !== 'limit')) {
    throw new HttpError(400, 'Only the limit field is accepted.');
  }
  if (body.limit === undefined) {
    return undefined;
  }
  if (
    typeof body.limit !== 'number' ||
    !Number.isInteger(body.limit) ||
    body.limit < 1 ||
    body.limit > 100
  ) {
    throw new HttpError(400, 'limit must be an integer between 1 and 100.');
  }
  return String(body.limit);
}

export function createRecommendationController(recommendationService) {
  async function sendRecommendations(userId, limit, response) {
    const result = await recommendationService.getPersonalized(userId, limit);
    response.status(200).json({
      success: true,
      message: result.message,
      data: result.data,
      fallback: result.fallback,
      adjustPreferences: result.adjustPreferences,
    });
  }

  return {
    async getPersonalized(request, response, next) {
      try {
        if (Object.keys(request.query).some((key) => key !== 'limit')) {
          throw new HttpError(400, 'Only the limit query parameter is accepted.');
        }
        await sendRecommendations(request.userId, request.query.limit, response);
      } catch (error) {
        next(error);
      }
    },

    async createPersonalized(request, response, next) {
      try {
        const limit = parsePostLimit(request.body);
        await sendRecommendations(request.userId, limit, response);
      } catch (error) {
        next(error);
      }
    },
  };
}

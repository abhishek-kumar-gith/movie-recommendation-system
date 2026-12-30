export function errorHandler(error, _request, response, next) {
  if (response.headersSent) {
    next(error);
    return;
  }

  if ([400, 401, 403, 404, 409, 429, 503].includes(error.statusCode)) {
    response.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
    return;
  }

  console.error('Unhandled movie API error:', error.name ?? 'Error');
  response.status(500).json({
    success: false,
    message: 'An unexpected server error occurred.',
  });
}

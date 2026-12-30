import cors from 'cors';
import express from 'express';
import '../config/env.js';
import { isDatabaseConnected } from '../config/db.js';
import { createAuthRoutes } from '../routes/authRoutes.js';
import { createMovieRoutes } from '../routes/movieRoutes.js';
import { createRecommendationRoutes } from '../routes/recommendationRoutes.js';
import { createUserRoutes } from '../routes/userRoutes.js';
import { csrfProtection } from '../middleware/csrfProtection.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { HttpError } from '../utils/httpError.js';

const app = express();
const allowedOrigins = new Set(
  [process.env.CLIENT_URL, ...(process.env.CLIENT_URLS ?? '').split(',')]
    .map((origin) => origin.trim())
    .filter(Boolean),
);

app.set('query parser', 'extended');
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
app.disable('x-powered-by');
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new HttpError(403, 'Request origin is not allowed.'));
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '100kb' }));
app.use(['/api/auth', '/api/users', '/api/recommendations'], (_request, response, next) => {
  response.set('Cache-Control', 'no-store');
  next();
});
app.use(csrfProtection);

app.get('/api/health', (_request, response) => {
  const databaseConnected = isDatabaseConnected();
  response.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? 'ok' : 'unhealthy',
    message: 'Movie Recommendation System API is running',
    database: {
      status: databaseConnected ? 'connected' : 'disconnected',
    },
  });
});

app.use('/api/movies', createMovieRoutes());
app.use('/api/auth', createAuthRoutes());
app.use('/api/users', createUserRoutes());
app.use('/api/recommendations', createRecommendationRoutes());
app.use((_request, response) => {
  response.status(404).json({
    success: false,
    message: 'API endpoint not found.',
  });
});
app.use(errorHandler);

export default app;

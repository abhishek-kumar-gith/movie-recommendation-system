import jwt from 'jsonwebtoken';
import { HttpError } from './httpError.js';

const TOKEN_ISSUER = 'movie-recommendation-system';
const TOKEN_AUDIENCE = 'movie-recommendation-system';

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new HttpError(
      503,
      'Authentication is unavailable until JWT_SECRET is configured with at least 32 bytes.',
    );
  }
  return secret;
}

export function createSessionToken(userId) {
  return jwt.sign({ sub: String(userId) }, getJwtSecret(), {
    expiresIn: '7d',
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
  });
}

export function verifySessionToken(token) {
  return jwt.verify(token, getJwtSecret(), {
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
  });
}

export function toPublicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    preferences: {
      favoriteGenres: [...(user.preferences?.favoriteGenres ?? [])],
      preferredLanguages: [...(user.preferences?.preferredLanguages ?? [])],
      minimumRating: user.preferences?.minimumRating ?? 0,
    },
    onboardingCompleted: Boolean(user.onboardingCompleted),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

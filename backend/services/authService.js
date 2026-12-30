import bcrypt from 'bcryptjs';
import {
  createSessionToken,
  getJwtSecret,
  toPublicUser,
} from '../utils/authUtils.js';
import { HttpError } from '../utils/httpError.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

export function normalizeEmail(value) {
  if (typeof value !== 'string') {
    throw new HttpError(400, 'Email must be a string.');
  }
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  return email;
}

function validateName(value) {
  if (typeof value !== 'string') {
    throw new HttpError(400, 'Name must be a string.');
  }
  const name = value.trim();
  if (!name || name.length > 80) {
    throw new HttpError(400, 'Name must be between 1 and 80 characters.');
  }
  return name;
}

function validatePassword(value) {
  if (
    typeof value !== 'string' ||
    !PASSWORD_PATTERN.test(value)
  ) {
    throw new HttpError(
      400,
      'Password must be 8 to 128 characters and include a letter and a number.',
    );
  }
  return value;
}

export function createAuthService(UserModel) {
  return {
    async register(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw new HttpError(400, 'A JSON request body is required.');
      }
      const name = validateName(input.name);
      const email = normalizeEmail(input.email);
      const password = validatePassword(input.password);
      getJwtSecret();
      const passwordHash = await bcrypt.hash(password, 12);

      let user;
      try {
        user = await UserModel.create({ name, email, passwordHash });
      } catch (error) {
        if (error?.code === 11000) {
          throw new HttpError(409, 'An account with this email already exists.');
        }
        throw error;
      }

      return {
        user: toPublicUser(user),
        token: createSessionToken(user._id),
      };
    },

    async login(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw new HttpError(400, 'A JSON request body is required.');
      }
      const email = normalizeEmail(input.email);
      if (typeof input.password !== 'string' || !input.password) {
        throw new HttpError(400, 'Password is required.');
      }

      const user = await UserModel.findOne({ email }).select('+passwordHash').exec();
      if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
        throw new HttpError(401, 'Email or password is incorrect.');
      }

      return {
        user: toPublicUser(user),
        token: createSessionToken(user._id),
      };
    },

    async getUserById(userId) {
      const user = await UserModel.findById(userId).exec();
      return user ? toPublicUser(user) : null;
    },
  };
}

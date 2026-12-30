import mongoose from 'mongoose';
import './env.js';

const DATABASE_NAME = 'movie_recommendation';
let connectionPromise;

function isValidMongoUri(uri) {
  try {
    const parsedUri = new URL(uri);
    return (
      ['mongodb:', 'mongodb+srv:'].includes(parsedUri.protocol) &&
      Boolean(parsedUri.hostname)
    );
  } catch {
    return false;
  }
}

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (connectionPromise) {
    return connectionPromise;
  }
  if (mongoose.connection.readyState === 2) {
    try {
      return await mongoose.connection.asPromise();
    } catch {
      throw new Error(
        'MongoDB connection failed. Check MONGO_URI, Atlas network access, and database user permissions.',
      );
    }
  }

  const mongoUri = process.env.MONGO_URI?.trim();
  if (!mongoUri) {
    throw new Error(
      'MONGO_URI is not configured. Set it in backend/.env or the process environment.',
    );
  }
  if (!isValidMongoUri(mongoUri)) {
    throw new Error(
      'MONGO_URI is invalid. Use a mongodb:// or mongodb+srv:// connection string with a hostname.',
    );
  }

  connectionPromise = (async () => {
    try {
      await mongoose.connect(mongoUri, { dbName: DATABASE_NAME });
      console.log(`Connected to MongoDB database "${DATABASE_NAME}".`);
      return mongoose.connection;
    } catch {
      connectionPromise = undefined;
      throw new Error(
        'MongoDB connection failed. Check MONGO_URI, Atlas network access, and database user permissions.',
      );
    }
  })();

  return connectionPromise;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState === 0) {
    connectionPromise = undefined;
    return;
  }

  try {
    await mongoose.disconnect();
  } catch {
    throw new Error('MongoDB disconnection failed.');
  } finally {
    connectionPromise = undefined;
  }
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

import '../config/env.js';
import app from './app.js';
import {
  connectDB,
  disconnectDB,
} from '../config/db.js';

const port = process.env.PORT || 5000;
let server;
let shutdownPromise;

async function shutdown(signal) {
  if (shutdownPromise) {
    return shutdownPromise;
  }

  shutdownPromise = (async () => {
    console.log(`${signal} received; shutting down Movie Recommendation System API.`);

    if (server) {
      try {
        await new Promise((resolve, reject) => {
          server.close((error) => {
            if (error) {
              reject(new Error(`HTTP server shutdown failed: ${error.message}`));
              return;
            }
            resolve();
          });
        });
      } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
      }
      server = undefined;
    }

    try {
      await disconnectDB();
      console.log('Movie Recommendation System API shut down cleanly.');
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  })();

  return shutdownPromise;
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await connectDB();
  server = app.listen(port, () => {
    console.log(`Movie Recommendation System API listening on port ${port}`);
  });
  server.on('error', (error) => {
    console.error(`HTTP server failed: ${error.message}`);
    process.exitCode = 1;
    void shutdown('server error');
  });
} catch (error) {
  console.error(`Server startup failed: ${error.message}`);
  process.exitCode = 1;
}

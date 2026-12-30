import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import '../config/env.js';
import {
  connectDB,
  disconnectDB,
  isDatabaseConnected,
} from '../config/db.js';
import Movie from '../models/Movie.js';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const backendDirectory = path.resolve(scriptDirectory, '..');
const defaultDatasetPath = path.join(
  backendDirectory,
  'dataset',
  'movies-cleaned.json',
);
const movieFields = [
  'movieId',
  'title',
  'genres',
  'rating',
  'releaseYear',
  'description',
  'posterUrl',
  'language',
  'duration',
];

function safeErrorMessage(error) {
  const message =
    typeof error?.message === 'string' ? error.message : 'Unknown error';
  return message.replace(/mongodb(?:\+srv)?:\/\/[^\s"'`]+/gi, '[MongoDB URI redacted]');
}

function createFailure(recordNumber, movieId, reasons, category = 'invalid') {
  return {
    recordNumber,
    movieId: movieId || null,
    category,
    reasons,
  };
}

async function validateDatasetRecords(records) {
  const movies = [];
  const failedRecords = [];
  const seenMovieIds = new Set();

  for (const [index, record] of records.entries()) {
    const recordNumber = index + 1;
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      failedRecords.push(
        createFailure(recordNumber, null, ['Record must be a movie object.']),
      );
      continue;
    }

    const movie = new Movie(record);
    try {
      await movie.validate();
    } catch (error) {
      failedRecords.push(
        createFailure(
          recordNumber,
          movie.movieId,
          Object.values(error.errors ?? {}).map((validationError) =>
            safeErrorMessage(validationError),
          ),
        ),
      );
      continue;
    }

    if (seenMovieIds.has(movie.movieId)) {
      failedRecords.push(
        createFailure(
          recordNumber,
          movie.movieId,
          [`Duplicate movieId in cleaned dataset: ${movie.movieId}`],
          'duplicate',
        ),
      );
      continue;
    }

    seenMovieIds.add(movie.movieId);
    movies.push(movie);
  }

  return { movies, failedRecords };
}

function toMovieFields(movie) {
  const object = typeof movie.toObject === 'function' ? movie.toObject() : movie;
  return Object.fromEntries(movieFields.map((field) => [field, object[field] ?? null]));
}

function sameMovieFields(existingMovie, nextMovie) {
  return movieFields.every((field) => {
    const currentValue = existingMovie[field] ?? null;
    const nextValue = nextMovie[field] ?? null;
    return JSON.stringify(currentValue) === JSON.stringify(nextValue);
  });
}

function countFrom(result, ...keys) {
  for (const key of keys) {
    const value = result?.[key];
    if (typeof value === 'number') {
      return value;
    }
  }
  return 0;
}

function getWriteErrors(error) {
  if (Array.isArray(error.writeErrors)) {
    return error.writeErrors;
  }
  if (typeof error.result?.getWriteErrors === 'function') {
    return error.result.getWriteErrors();
  }
  return [];
}

function applyBulkErrorSummary(
  summary,
  error,
  operationRecordNumbers,
  operationMovieIds,
  unchangedCount,
) {
  const result = error.result ?? error;
  summary.newlyInsertedRecords = countFrom(
    result,
    'upsertedCount',
    'nUpserted',
  );
  summary.matchedExistingRecords =
    unchangedCount + countFrom(result, 'matchedCount', 'nMatched');
  summary.modifiedExistingRecords = countFrom(
    result,
    'modifiedCount',
    'nModified',
  );

  const writeErrors = getWriteErrors(error);
  if (writeErrors.length) {
    for (const writeError of writeErrors) {
      const recordNumber = operationRecordNumbers[writeError.index] ?? null;
      const movieId = operationMovieIds[writeError.index] ?? null;
      summary.failedRecords.push(
        createFailure(
          recordNumber,
          movieId,
          [safeErrorMessage(writeError.err ?? writeError)],
          'database',
        ),
      );
    }
  } else {
    summary.failureReason = `Bulk write failed; the database reported: ${safeErrorMessage(error)}`;
    summary.failedRecords.push(
      createFailure(
        null,
        null,
        ['Bulk write outcome could not be attributed to individual records.'],
        'database',
      ),
    );
  }
}

function printSummary(summary) {
  console.log('Movie database seeding summary');
  console.log(`Total dataset records: ${summary.totalDatasetRecords ?? 'Unavailable'}`);
  console.log(`Valid records: ${summary.validRecords}`);
  console.log(`Newly inserted records: ${summary.newlyInsertedRecords}`);
  console.log(`Matched existing records: ${summary.matchedExistingRecords}`);
  console.log(`Modified existing records: ${summary.modifiedExistingRecords}`);
  console.log(`Failed records: ${summary.failedRecords.length}`);
  for (const record of summary.failedRecords) {
    console.log(
      `  Record ${record.recordNumber ?? 'unknown'} (${record.movieId ?? 'unknown'}): ${record.reasons.join('; ')}`,
    );
  }
  if (summary.failureReason) {
    console.log(`Failure reason: ${summary.failureReason}`);
  }
  console.log(
    `Total movies currently stored: ${summary.totalMoviesCurrentlyStored ?? 'Unavailable'}`,
  );
  console.log(`Database connection status: ${summary.databaseConnectionStatus}`);
  console.log(`Final seeding status: ${summary.finalStatus.toUpperCase()}`);
}

export async function seedMovies({ datasetPath = defaultDatasetPath } = {}) {
  const summary = {
    totalDatasetRecords: null,
    validRecords: 0,
    newlyInsertedRecords: 0,
    matchedExistingRecords: 0,
    modifiedExistingRecords: 0,
    failedRecords: [],
    totalMoviesCurrentlyStored: null,
    databaseConnectionStatus: 'unavailable',
    finalStatus: 'failed',
    failureReason: null,
  };
  let connected = false;

  try {
    await connectDB();
    connected = true;
    summary.databaseConnectionStatus = 'connected';
  } catch (error) {
    summary.failureReason = safeErrorMessage(error);
  }

  let movies = [];
  try {
    let records;
    try {
      records = JSON.parse(await readFile(path.resolve(datasetPath), 'utf8'));
    } catch (error) {
      throw new Error(
        `Unable to read cleaned movie dataset: ${safeErrorMessage(error)}`,
        { cause: error },
      );
    }
    if (!Array.isArray(records) || records.length === 0) {
      throw new Error('Cleaned movie dataset must be a non-empty JSON array.');
    }
    summary.totalDatasetRecords = records.length;

    const validation = await validateDatasetRecords(records);
    movies = validation.movies;
    summary.validRecords = validation.movies.length;
    summary.failedRecords.push(...validation.failedRecords);
  } catch (error) {
    summary.failureReason ??= safeErrorMessage(error);
  }

  try {
    if (connected && !summary.failureReason && summary.failedRecords.length === 0) {
      await Movie.init();

      const movieIds = movies.map((movie) => movie.movieId);
      const existingMovies = await Movie.find({ movieId: { $in: movieIds } })
        .select(movieFields.join(' '))
        .lean()
        .exec();
      const existingById = new Map(
        existingMovies.map((movie) => [movie.movieId, movie]),
      );
      const operations = [];
      const operationRecordNumbers = [];
      const operationMovieIds = [];
      let unchangedExistingCount = 0;

      for (const [index, movie] of movies.entries()) {
        const fields = toMovieFields(movie);
        const existing = existingById.get(movie.movieId);
        if (existing && sameMovieFields(existing, fields)) {
          unchangedExistingCount += 1;
          continue;
        }

        operations.push({
          updateOne: {
            filter: { movieId: movie.movieId },
            update: { $set: fields },
            upsert: true,
          },
        });
        operationRecordNumbers.push(index + 1);
        operationMovieIds.push(movie.movieId);
      }

      summary.matchedExistingRecords = unchangedExistingCount;
      if (operations.length) {
        try {
          const result = await Movie.bulkWrite(operations, { ordered: false });
          summary.newlyInsertedRecords = result.upsertedCount;
          summary.matchedExistingRecords += result.matchedCount;
          summary.modifiedExistingRecords = result.modifiedCount;
        } catch (error) {
          applyBulkErrorSummary(
            summary,
            error,
            operationRecordNumbers,
            operationMovieIds,
            unchangedExistingCount,
          );
        }
      }
    }
  } catch (error) {
    summary.failureReason ??= safeErrorMessage(error);
  } finally {
    if (connected && isDatabaseConnected()) {
      try {
        summary.totalMoviesCurrentlyStored = await Movie.countDocuments({});
      } catch (error) {
        summary.failureReason ??=
          `Unable to count stored movies: ${safeErrorMessage(error)}`;
      }
    }

    if (connected) {
      try {
        await disconnectDB();
      } catch (error) {
        summary.failureReason ??= safeErrorMessage(error);
      }
    }
  }

  const missingConfiguration =
    summary.failureReason?.startsWith('MONGO_URI is not configured') ||
    summary.failureReason?.startsWith('MONGO_URI is invalid');
  summary.finalStatus = missingConfiguration
    ? 'blocked'
    : summary.failureReason || summary.failedRecords.length > 0
      ? 'failed'
      : 'success';
  printSummary(summary);
  return summary;
}

function isMainModule() {
  const invokedPath = process.argv[1];
  return invokedPath
    ? pathToFileURL(path.resolve(invokedPath)).href === import.meta.url
    : false;
}

if (isMainModule()) {
  const summary = await seedMovies();
  if (summary.finalStatus !== 'success') {
    process.exitCode = 1;
  }
}

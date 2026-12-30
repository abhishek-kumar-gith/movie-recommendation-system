import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import Movie from '../models/Movie.js';
import {
  applyApprovedEnrichment,
  planMovieEnrichmentBatch,
} from '../services/movieEnrichmentService.js';
import { createTmdbService } from '../services/tmdbService.js';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const backendDirectory = path.resolve(scriptDirectory, '..');
const dryRun = process.argv.includes('--dry-run');
const refresh = process.argv.includes('--refresh');
const selectedMovieFields = [
  'movieId',
  'title',
  'releaseYear',
  'language',
  'originalTitle',
  'original_title',
  'tmdbId',
  'posterUrl',
  'backdropUrl',
].join(' ');

function safeErrorMessage(error) {
  let message =
    typeof error?.message === 'string' ? error.message : 'Unknown error';
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (token) message = message.replaceAll(token, '[TMDB token redacted]');
  return message
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'`]+/gi, '[MongoDB URI redacted]');
}

function summarizePlans(movies, plans, options) {
  const count = (predicate) => plans.filter(predicate).length;
  return {
    generatedAt: new Date().toISOString(),
    mode: options.dryRun ? 'dry-run' : 'apply',
    refresh: options.refresh,
    totalMovies: movies.length,
    matchedMovies: count((plan) => plan.status === 'matched'),
    unmatchedMovies: count((plan) => plan.status === 'unmatched'),
    ambiguousMovies: count((plan) => plan.status === 'ambiguous'),
    failedMovies: count((plan) => plan.status === 'error'),
    moviesWithPosters: count(
      (plan) => plan.status === 'matched' && plan.posterAvailable,
    ),
    moviesWithBackdrops: count(
      (plan) => plan.status === 'matched' && plan.backdropAvailable,
    ),
    plannedPosterUpdates: count(
      (plan) =>
        plan.status === 'matched' &&
        Object.hasOwn(plan.updates, 'posterUrl') &&
        plan.updates.posterUrl !== null,
    ),
    plannedBackdropUpdates: count(
      (plan) =>
        plan.status === 'matched' &&
        Object.hasOwn(plan.updates, 'backdropUrl') &&
        plan.updates.backdropUrl !== null,
    ),
    databaseWriteOperations: 0,
    unmatched: plans
      .filter((plan) => plan.status === 'unmatched')
      .map(({ movieId, title, releaseYear, matchReason, candidates }) => ({
        movieId,
        title,
        releaseYear,
        matchReason,
        candidates,
      })),
    ambiguous: plans
      .filter((plan) => plan.status === 'ambiguous')
      .map(({ movieId, title, releaseYear, matchReason, candidates }) => ({
        movieId,
        title,
        releaseYear,
        matchReason,
        candidates,
      })),
    failures: plans
      .filter((plan) => plan.status === 'error')
      .map(({ movieId, title, error }) => ({
        movieId,
        title,
        error,
      })),
    plan: plans,
  };
}

function printSummary(summary, reportPath) {
  console.log(`TMDB movie enrichment ${summary.mode} summary`);
  console.log(`Total movies inspected: ${summary.totalMovies}`);
  console.log(`Uniquely verified matches: ${summary.matchedMovies}`);
  console.log(`Movies with TMDB posters: ${summary.moviesWithPosters}`);
  console.log(`Movies with TMDB backdrops: ${summary.moviesWithBackdrops}`);
  console.log(`Unmatched movies: ${summary.unmatchedMovies}`);
  console.log(`Ambiguous movies: ${summary.ambiguousMovies}`);
  console.log(`Movie lookup failures: ${summary.failedMovies}`);
  console.log(`Database write operations: ${summary.databaseWriteOperations}`);
  console.log(`Report file: ${reportPath}`);

  for (const movie of summary.unmatched) {
    console.log(`UNMATCHED ${movie.movieId} ${movie.title} (${movie.releaseYear})`);
  }
  for (const movie of summary.ambiguous) {
    console.log(`AMBIGUOUS ${movie.movieId} ${movie.title} (${movie.releaseYear})`);
  }
  for (const movie of summary.failures) {
    console.log(`ERROR ${movie.movieId} ${movie.title}: ${movie.error}`);
  }
}

export async function enrichMovies({
  isDryRun = dryRun,
  refreshExisting = refresh,
  movieModel = Movie,
  tmdbService = createTmdbService(),
} = {}) {
  let connected = false;
  try {
    await connectDB();
    connected = true;

    const movies = await movieModel
      .find({})
      .select(selectedMovieFields)
      .lean()
      .exec();
    const configuration = await tmdbService.getConfiguration();
    const plans = await planMovieEnrichmentBatch(movies, {
      tmdbService,
      configuration,
      refresh: refreshExisting,
      concurrency: 2,
    });
    const summary = summarizePlans(movies, plans, {
      dryRun: isDryRun,
      refresh: refreshExisting,
    });

    if (!isDryRun) {
      const results = await applyApprovedEnrichment(plans, movieModel);
      summary.databaseWriteOperations = results.length;
      summary.modifiedMovies = results.filter(
        (result) => result.modifiedCount > 0,
      ).length;
      summary.matchedDatabaseMovies = results.reduce(
        (total, result) => total + result.matchedCount,
        0,
      );
    }

    const reportDirectory = path.join(backendDirectory, 'reports');
    await mkdir(reportDirectory, { recursive: true });
    const reportName = isDryRun
      ? 'tmdb-enrichment-dry-run.json'
      : 'tmdb-enrichment-result.json';
    const reportPath = path.join(reportDirectory, reportName);
    await writeFile(reportPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
    printSummary(summary, path.relative(backendDirectory, reportPath));
    return summary;
  } catch (error) {
    console.error(`TMDB enrichment failed: ${safeErrorMessage(error)}`);
    throw new Error(safeErrorMessage(error), { cause: error });
  } finally {
    if (connected) await disconnectDB();
  }
}

function isMainModule() {
  const invokedPath = process.argv[1];
  return invokedPath
    ? pathToFileURL(path.resolve(invokedPath)).href === import.meta.url
    : false;
}

if (isMainModule()) {
  try {
    const summary = await enrichMovies();
    if (summary.failedMovies > 0) process.exitCode = 1;
  } catch (error) {
    if (!error.message?.startsWith('TMDB enrichment failed:')) {
      console.error(`TMDB enrichment failed: ${safeErrorMessage(error)}`);
    }
    process.exitCode = 1;
  }
}

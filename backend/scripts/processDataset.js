import { createReadStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import csv from 'csv-parser';
import {
  generateDuplicateDetectionKeys,
  normalizeMovieRecord,
  validateMovieRecord,
} from '../utils/datasetUtils.js';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const backendDirectory = path.resolve(scriptDirectory, '..');
const defaultDatasetDirectory = path.join(backendDirectory, 'dataset');
const defaultInputPath = path.join(defaultDatasetDirectory, 'movies.csv');
const requiredHeaders = [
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

function readCsvRecords(inputPath) {
  return new Promise((resolve, reject) => {
    const records = [];
    const parser = csv({
      strict: false,
      mapHeaders: ({ header }) => header?.replace(/^\uFEFF/, '').trim(),
    });
    const input = createReadStream(inputPath);

    input.on('error', (error) => {
      reject(new Error(`Unable to read dataset "${inputPath}": ${error.message}`, { cause: error }));
    });
    parser.on('error', (error) => {
      reject(new Error(`Unable to parse dataset "${inputPath}": ${error.message}`, { cause: error }));
    });
    parser.on('data', (record) => {
      records.push({ rowNumber: records.length + 2, record });
    });
    parser.on('end', () => {
      const headers = parser.headers ?? [];
      const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
      const duplicateHeaders = headers.filter(
        (header, index) => headers.indexOf(header) !== index,
      );

      if (missingHeaders.length || duplicateHeaders.length) {
        const reasons = [];
        if (missingHeaders.length) {
          reasons.push(`missing required headers: ${missingHeaders.join(', ')}`);
        }
        if (duplicateHeaders.length) {
          reasons.push(`duplicate headers: ${[...new Set(duplicateHeaders)].join(', ')}`);
        }
        reject(new Error(`Invalid CSV header: ${reasons.join('; ')}`));
        return;
      }

      resolve(records);
    });

    input.pipe(parser);
  });
}

function createRejectedRecord(rowNumber, record, category, reasons) {
  const normalized = normalizeMovieRecord(record);

  return {
    rowNumber,
    movieId: normalized.movieId || null,
    title: normalized.title || null,
    category,
    reasons,
  };
}

function rejectRecord(rejectedRecords, rowNumber, record, category, reasons) {
  rejectedRecords.push(
    createRejectedRecord(rowNumber, record, category, reasons),
  );
}

function getCsvShapeErrors(record) {
  const errors = [];
  const missingHeaders = requiredHeaders.filter(
    (header) => !Object.hasOwn(record, header) || record[header] === undefined,
  );
  const extraColumns = Object.keys(record).filter((header) => /^_\d+$/.test(header));

  if (missingHeaders.length) {
    errors.push(`CSV row is missing column(s): ${missingHeaders.join(', ')}`);
  }
  if (extraColumns.length) {
    errors.push('CSV row has more fields than the header');
  }

  return errors;
}

function createProcessingReport({
  records,
  movies,
  rejectedRecords,
  processingTimestamp,
}) {
  return {
    processingTimestamp,
    totalInputRecords: records.length,
    totalValidRecords: movies.length,
    totalRejectedRecords: rejectedRecords.length,
    duplicateRecordCount: rejectedRecords.filter(
      (record) => record.category === 'duplicate',
    ).length,
    invalidRecordCount: rejectedRecords.filter(
      (record) => record.category === 'invalid',
    ).length,
    availableGenres: [...new Set(movies.flatMap((movie) => movie.genres))].sort(),
    availableLanguages: [...new Set(movies.map((movie) => movie.language))].sort(),
    rejectedRecords,
  };
}

function printProcessingSummary(report, outputPaths) {
  console.log('Dataset processing complete');
  console.log(`Input records: ${report.totalInputRecords}`);
  console.log(`Valid records: ${report.totalValidRecords}`);
  console.log(`Rejected records: ${report.totalRejectedRecords}`);
  console.log(`  Duplicate records: ${report.duplicateRecordCount}`);
  console.log(`  Invalid records: ${report.invalidRecordCount}`);
  console.log(`Unique genres: ${report.availableGenres.join(', ') || 'None'}`);
  console.log(`Languages: ${report.availableLanguages.join(', ') || 'None'}`);
  console.log(`Cleaned dataset: ${outputPaths.cleanedPath}`);
  console.log(`Processing report: ${outputPaths.reportPath}`);
}

export async function processDataset({
  inputPath = defaultInputPath,
  outputDirectory = defaultDatasetDirectory,
  processedAt = new Date().toISOString(),
} = {}) {
  const resolvedInputPath = path.resolve(inputPath);
  const resolvedOutputDirectory = path.resolve(outputDirectory);
  const records = await readCsvRecords(resolvedInputPath);
  const movies = [];
  const rejectedRecords = [];
  const seenMovieIds = new Set();
  const seenTitleYears = new Set();

  for (const { rowNumber, record } of records) {
    const shapeErrors = getCsvShapeErrors(record);
    if (shapeErrors.length) {
      rejectRecord(rejectedRecords, rowNumber, record, 'invalid', shapeErrors);
      continue;
    }

    const movie = normalizeMovieRecord(record);
    const validationErrors = validateMovieRecord(movie);
    if (validationErrors.length) {
      rejectRecord(rejectedRecords, rowNumber, record, 'invalid', validationErrors);
      continue;
    }

    const duplicateKeys = generateDuplicateDetectionKeys(movie);
    const duplicateReasons = [];
    if (seenMovieIds.has(duplicateKeys.movieId)) {
      duplicateReasons.push(`duplicate movieId: ${duplicateKeys.movieId}`);
    }
    if (seenTitleYears.has(duplicateKeys.titleReleaseYear)) {
      duplicateReasons.push(
        `duplicate title and releaseYear: ${movie.title} (${movie.releaseYear})`,
      );
    }
    if (duplicateReasons.length) {
      rejectRecord(
        rejectedRecords,
        rowNumber,
        record,
        'duplicate',
        duplicateReasons,
      );
      continue;
    }

    seenMovieIds.add(duplicateKeys.movieId);
    seenTitleYears.add(duplicateKeys.titleReleaseYear);
    movies.push(movie);
  }

  const report = createProcessingReport({
    records,
    movies,
    rejectedRecords,
    processingTimestamp: processedAt,
  });
  const cleanedPath = path.join(resolvedOutputDirectory, 'movies-cleaned.json');
  const reportPath = path.join(resolvedOutputDirectory, 'processing-report.json');

  try {
    await mkdir(resolvedOutputDirectory, { recursive: true });
    await Promise.all([
      writeFile(cleanedPath, `${JSON.stringify(movies, null, 2)}\n`, 'utf8'),
      writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8'),
    ]);
  } catch (error) {
    throw new Error(
      `Unable to write dataset outputs to "${resolvedOutputDirectory}": ${error.message}`,
      { cause: error },
    );
  }

  return {
    movies,
    report,
    outputPaths: { cleanedPath, reportPath },
  };
}

function isMainModule() {
  const invokedPath = process.argv[1];
  return invokedPath
    ? pathToFileURL(path.resolve(invokedPath)).href === import.meta.url
    : false;
}

if (isMainModule()) {
  try {
    const { report, outputPaths } = await processDataset();
    printProcessingSummary(report, outputPaths);
  } catch (error) {
    console.error(`Dataset processing failed: ${error.message}`);
    process.exitCode = 1;
  }
}

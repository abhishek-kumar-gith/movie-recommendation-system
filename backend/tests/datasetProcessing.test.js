import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  generateDuplicateDetectionKeys,
  normalizeGenreName,
  normalizeLanguageName,
  normalizeMovieId,
  normalizeMovieRecord,
  parseGenres,
  parseNumericField,
  removeDuplicateGenres,
  trimString,
  validateMovieRecord,
} from '../utils/datasetUtils.js';
import { processDataset } from '../scripts/processDataset.js';

const fixturePath = fileURLToPath(
  new URL('./fixtures/movies-invalid.csv', import.meta.url),
);
const headers = [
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

function createRawMovie(overrides = {}) {
  return {
    movieId: 'MOV123',
    title: 'Example Movie',
    genres: 'Drama|Romance',
    rating: '8.5',
    releaseYear: '2020',
    description: 'An illustrative description.',
    posterUrl: '',
    language: 'English',
    duration: '120',
    ...overrides,
  };
}

function encodeCsvField(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function makeCsv(records) {
  return [
    headers.join(','),
    ...records.map((record) =>
      headers.map((header) => encodeCsvField(record[header])).join(','),
    ),
    '',
  ].join('\n');
}

async function withTemporaryDirectory(callback) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'movie-dataset-'));
  try {
    await callback(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test('trims strings and normalizes movie IDs without changing title case', () => {
  assert.equal(trimString('  Example Movie  '), 'Example Movie');
  assert.equal(normalizeMovieId('  mov123  '), 'MOV123');

  const movie = normalizeMovieRecord(
    createRawMovie({ movieId: ' mov123 ', title: '  Inception  ' }),
  );
  assert.equal(movie.movieId, 'MOV123');
  assert.equal(movie.title, 'Inception');
});

test('normalizes genre capitalization and science-fiction aliases', () => {
  assert.equal(normalizeGenreName('action'), 'Action');
  assert.equal(normalizeGenreName('SCI-FI'), 'Sci-Fi');
  assert.equal(normalizeGenreName('Sci Fi'), 'Sci-Fi');
  assert.equal(normalizeGenreName('Science Fiction'), 'Sci-Fi');
  assert.equal(normalizeGenreName('music'), 'Music');
  assert.equal(normalizeGenreName('WAR'), 'War');
  assert.equal(normalizeGenreName('  unknown genre  '), null);
});

test('converts pipe-delimited genres to normalized unique arrays', () => {
  assert.deepEqual(parseGenres('action|SCI-FI|thriller|Action'), [
    'Action',
    'Sci-Fi',
    'Thriller',
  ]);
  assert.deepEqual(
    removeDuplicateGenres(['Drama', 'drama', 'Comedy', 'Comedy']),
    ['Drama', 'Comedy'],
  );
  assert.deepEqual(normalizeMovieRecord(createRawMovie({ genres: 'Drama|drama' })).genres, [
    'Drama',
  ]);
});

test('normalizes language names consistently', () => {
  assert.equal(normalizeLanguageName('  hINDI '), 'Hindi');
  assert.equal(normalizeLanguageName('ENGLISH'), 'English');
  assert.equal(normalizeLanguageName(' kannada '), 'Kannada');
  assert.equal(normalizeLanguageName('french'), 'French');
});

test('converts only complete finite numeric values', () => {
  assert.equal(parseNumericField(' 8.5 '), 8.5);
  assert.equal(parseNumericField('2010'), 2010);
  assert.equal(parseNumericField(''), null);
  assert.equal(parseNumericField('   '), null);
  assert.equal(parseNumericField('8minutes'), null);
  assert.equal(parseNumericField('Infinity'), null);
  assert.equal(parseNumericField('NaN'), null);

  const movie = normalizeMovieRecord(createRawMovie());
  assert.equal(movie.rating, 8.5);
  assert.equal(movie.releaseYear, 2020);
  assert.equal(movie.duration, 120);
});

test('normalizes empty optional fields to null', () => {
  const movie = normalizeMovieRecord(createRawMovie({ description: ' ', posterUrl: '' }));
  assert.equal(movie.description, null);
  assert.equal(movie.posterUrl, null);
  assert.deepEqual(validateMovieRecord(movie), []);

  const absentOptionalFields = normalizeMovieRecord(
    createRawMovie({ description: undefined, posterUrl: undefined }),
  );
  assert.equal(absentOptionalFields.description, null);
  assert.equal(absentOptionalFields.posterUrl, null);
});

test('validates missing required fields and genres', () => {
  const movie = normalizeMovieRecord(
    createRawMovie({
      movieId: '',
      title: ' ',
      genres: '',
      rating: '',
      releaseYear: '',
      language: '',
      duration: '',
    }),
  );
  const errors = validateMovieRecord(movie);
  for (const field of ['movieId', 'title', 'genres', 'rating', 'releaseYear', 'language', 'duration']) {
    assert.ok(errors.some((error) => error.startsWith(`${field} `)), `${field} should be rejected`);
  }

  const mixedValidAndInvalidGenres = validateMovieRecord(
    normalizeMovieRecord(createRawMovie({ genres: 'Action|Unknown Genre' })),
  );
  assert.ok(mixedValidAndInvalidGenres.some((error) => error.startsWith('genres ')));
});

test('rejects empty and invalid ratings but accepts boundary values', () => {
  for (const value of ['', ' ', 'NaN', 'Infinity', '8stars', '-0.1', '10.1']) {
    const errors = validateMovieRecord(
      normalizeMovieRecord(createRawMovie({ rating: value })),
    );
    assert.ok(errors.some((error) => error.startsWith('rating ')), `${value} should be rejected`);
  }
  for (const value of ['0', '10']) {
    assert.deepEqual(
      validateMovieRecord(normalizeMovieRecord(createRawMovie({ rating: value }))),
      [],
    );
  }
});

test('rejects invalid, fractional, and out-of-range release years', () => {
  const invalidYears = ['1887', '2020.5', String(new Date().getFullYear() + 1), 'not-a-year'];
  for (const value of invalidYears) {
    const errors = validateMovieRecord(
      normalizeMovieRecord(createRawMovie({ releaseYear: value })),
    );
    assert.ok(errors.some((error) => error.startsWith('releaseYear ')), `${value} should be rejected`);
  }
});

test('rejects non-positive, fractional, and non-numeric durations', () => {
  for (const value of ['0', '-1', '1.5', 'unknown', 'Infinity']) {
    const errors = validateMovieRecord(
      normalizeMovieRecord(createRawMovie({ duration: value })),
    );
    assert.ok(errors.some((error) => error.startsWith('duration ')), `${value} should be rejected`);
  }
});

test('builds duplicate detection keys from normalized IDs and title/year', () => {
  assert.deepEqual(
    generateDuplicateDetectionKeys(
      normalizeMovieRecord(createRawMovie({ movieId: ' mov123 ', title: ' Inception ' })),
    ),
    {
      movieId: 'MOV123',
      titleReleaseYear: '["inception",2020]',
    },
  );
});

test('processes the invalid fixture in a temporary output directory', async () => {
  await withTemporaryDirectory(async (directory) => {
    const outputDirectory = path.join(directory, 'output');
    const result = await processDataset({ inputPath: fixturePath, outputDirectory });
    const report = JSON.parse(
      await readFile(path.join(outputDirectory, 'processing-report.json'), 'utf8'),
    );

    assert.equal(result.report.totalInputRecords, 9);
    assert.equal(result.report.totalValidRecords, 3);
    assert.equal(result.report.totalRejectedRecords, 6);
    assert.equal(result.report.duplicateRecordCount, 1);
    assert.equal(result.report.invalidRecordCount, 5);
    assert.ok(Number.isFinite(Date.parse(result.report.processingTimestamp)));
    assert.equal(
      result.report.totalInputRecords,
      result.report.totalValidRecords + result.report.totalRejectedRecords,
    );
    assert.equal(report.rejectedRecords.length, 6);
    assert.ok(report.rejectedRecords.some((record) => record.rowNumber === 3));
    assert.ok(
      report.rejectedRecords.some(
        (record) =>
          record.rowNumber === 10 &&
          record.reasons.some((reason) => reason.includes('missing column')),
      ),
    );
    assert.ok(result.movies.some((movie) => movie.movieId === 'BAD004' && movie.genres[0] === 'Action'));
    assert.ok(result.movies.some((movie) => movie.movieId === 'BAD005' && movie.language === 'Kannada'));
  });
});

test('rejects CSV files with missing required headers', async () => {
  await withTemporaryDirectory(async (directory) => {
    const inputPath = path.join(directory, 'missing-header.csv');
    await writeFile(
      inputPath,
      'movieId,title,genres,rating,releaseYear,description,language,duration\n',
    );

    await assert.rejects(
      processDataset({
        inputPath,
        outputDirectory: path.join(directory, 'output'),
      }),
      /missing required headers: posterUrl/,
    );
  });
});

test('rejects CSV rows with extra columns and records their source row', async () => {
  await withTemporaryDirectory(async (directory) => {
    const inputPath = path.join(directory, 'extra-column.csv');
    const rows = makeCsv([createRawMovie()]).trimEnd().split('\n');
    rows[1] += ',unexpected';
    await writeFile(inputPath, `${rows.join('\n')}\n`);

    const result = await processDataset({
      inputPath,
      outputDirectory: path.join(directory, 'output'),
    });
    assert.equal(result.report.totalInputRecords, 1);
    assert.equal(result.report.totalRejectedRecords, 1);
    assert.equal(result.report.invalidRecordCount, 1);
    assert.equal(result.report.rejectedRecords[0].rowNumber, 2);
    assert.ok(
      result.report.rejectedRecords[0].reasons.some((reason) =>
        reason.includes('more fields than the header'),
      ),
    );
  });
});

test('rejects duplicate IDs and case-insensitive title/year pairs', async () => {
  await withTemporaryDirectory(async (directory) => {
    const inputPath = path.join(directory, 'duplicates.csv');
    const records = [
      createRawMovie({ movieId: 'MOV001', title: 'Example Movie', releaseYear: '2020' }),
      createRawMovie({ movieId: 'mov001', title: 'Different Movie', releaseYear: '2021' }),
      createRawMovie({ movieId: 'MOV003', title: 'example movie', releaseYear: '2020' }),
    ];
    await writeFile(inputPath, makeCsv(records));

    const result = await processDataset({
      inputPath,
      outputDirectory: path.join(directory, 'output'),
    });
    assert.equal(result.movies.length, 1);
    assert.equal(result.report.duplicateRecordCount, 2);
    assert.equal(result.report.invalidRecordCount, 0);
    assert.ok(result.report.rejectedRecords[0].reasons.some((reason) => reason.includes('movieId')));
    assert.ok(result.report.rejectedRecords[1].reasons.some((reason) => reason.includes('title')));
  });
});

test('does not let an invalid record reserve an ID used by a later valid record', async () => {
  await withTemporaryDirectory(async (directory) => {
    const inputPath = path.join(directory, 'invalid-before-valid.csv');
    await writeFile(
      inputPath,
      makeCsv([
        createRawMovie({ movieId: 'MOV777', title: '' }),
        createRawMovie({ movieId: 'mov777', title: 'Recovered Movie' }),
      ]),
    );

    const result = await processDataset({
      inputPath,
      outputDirectory: path.join(directory, 'output'),
    });
    assert.equal(result.movies.length, 1);
    assert.equal(result.movies[0].movieId, 'MOV777');
    assert.equal(result.report.invalidRecordCount, 1);
    assert.equal(result.report.duplicateRecordCount, 0);
  });
});

test('parses quoted CSV fields and writes the expected JSON structure', async () => {
  await withTemporaryDirectory(async (directory) => {
    const inputPath = path.join(directory, 'quoted.csv');
    await writeFile(
      inputPath,
      makeCsv([
        createRawMovie({
          title: 'The "Great", Film',
          description: 'A quoted, original "story".',
          posterUrl: '',
        }),
      ]),
    );

    const result = await processDataset({
      inputPath,
      outputDirectory: path.join(directory, 'output'),
    });
    const [movie] = result.movies;
    assert.equal(movie.title, 'The "Great", Film');
    assert.equal(movie.description, 'A quoted, original "story".');
    assert.equal(movie.posterUrl, null);
    assert.deepEqual(movie.genres, ['Drama', 'Romance']);
    assert.equal(typeof movie.rating, 'number');
    assert.equal(typeof movie.releaseYear, 'number');
    assert.equal(typeof movie.duration, 'number');
  });
});

test('reports missing input files without creating output files', async () => {
  await withTemporaryDirectory(async (directory) => {
    const outputDirectory = path.join(directory, 'output');
    await assert.rejects(
      processDataset({
        inputPath: path.join(directory, 'missing.csv'),
        outputDirectory,
      }),
      /Unable to read dataset/,
    );
  });
});

test('reports output file write failures clearly', async () => {
  await withTemporaryDirectory(async (directory) => {
    const inputPath = path.join(directory, 'valid.csv');
    const outputPath = path.join(directory, 'not-a-directory');
    await writeFile(inputPath, makeCsv([createRawMovie()]));
    await writeFile(outputPath, 'blocking file');

    await assert.rejects(
      processDataset({ inputPath, outputDirectory: outputPath }),
      /Unable to write dataset outputs/,
    );
  });
});

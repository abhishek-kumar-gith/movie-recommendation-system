# Sample movie dataset

## Purpose

`movies.csv` is a small, local sample dataset for movie-data processing,
validation, search, filtering, and recommendation exercises. The Phase 3
processor creates a normalized JSON copy and report; the raw CSV remains
unchanged. The data does not connect to MongoDB or power an API.

## Source and limitations

The file is a manually curated illustrative sample, not an official catalog or
a feed from a movie database. Movie titles and selected language/year details
are included to make examples recognizable, but have not been independently
verified against authoritative sources. Ratings, genre classifications,
descriptions, durations, and all other unverified metadata are illustrative
sample values, not live, official, or verified information. Ratings are not
critic or audience scores. Descriptions are original short summaries written
for this project. Poster URLs are intentionally empty; no external image source
or paid API is required.

The dataset is not comprehensive, and genre labels, language labels, release
years, durations, and ratings should not be treated as authoritative movie
metadata.

## Columns

The CSV header is:

```text
movieId,title,genres,rating,releaseYear,description,posterUrl,language,duration
```

| Column | Data type | Description |
| --- | --- | --- |
| `movieId` | String | Project-local unique identifier, such as `MOV001`. |
| `title` | String | Movie title. |
| `genres` | String | One or more genre labels separated by `|`. |
| `rating` | Number (decimal) | Illustrative rating from 0 through 10. |
| `releaseYear` | Number (integer) | Illustrative numeric release year. |
| `description` | String | Original, short illustrative description. |
| `posterUrl` | String | Poster URL when available; blank in this sample. |
| `language` | String | Consistent language label: Hindi, English, Tamil, Telugu, Malayalam, or Kannada. |
| `duration` | Number (integer) | Illustrative duration in minutes. |

CSV fields containing commas or quotation marks are quoted and escaped
according to standard CSV conventions.

## Genres and rating scale

Multiple genres use the pipe character (`|`) with consistent title
capitalization. The genre vocabulary covers Action, Comedy, Drama, Romance,
Horror, Thriller, Sci-Fi, Adventure, Animation, Crime, Mystery, Fantasy,
Family, and Sports.

Ratings are numeric and use a 0–10 scale. They are illustrative values only,
not live or verified scores.

## Processing, cleaning, and validation

Run the dataset processing script and its tests from the `backend` directory:

```bash
npm run process:dataset
npm run test:dataset
```

The processor uses `csv-parser` and the reusable functions in
`../utils/datasetUtils.js`. It trims string values, uppercases movie IDs,
preserves title capitalization, normalizes genre and language capitalization,
maps `sci-fi`, `Sci Fi`, and `Science Fiction` to `Sci-Fi`, and removes
duplicate genres. `Music` and `War` are accepted as additional legitimate
genre labels. Numeric fields are parsed strictly; empty, partial, non-finite,
out-of-range, or otherwise invalid values are rejected rather than fabricated.

`movieId`, `title`, `genres`, `rating`, `releaseYear`, `language`, and
`duration` are required. Descriptions and poster URLs are optional; blank
values are represented as JSON `null`. Valid records require a rating from 0
to 10, an integer release year from 1888 through the current year, and a
positive integer duration in minutes.

Duplicate checks use the normalized movie ID and a case-insensitive title
combined with release year. The first valid occurrence is kept. Invalid
records do not reserve duplicate keys, so a later valid record with that ID
can be accepted. Rejections are categorized as `duplicate` or `invalid` and
include their CSV row number and reasons.

The script generates:

- `movies-cleaned.json` — a formatted JSON array with normalized strings,
  genre arrays, numeric rating/year/duration values, and `null` for empty
  optional fields.
- `processing-report.json` — processing timestamp, input/valid/rejected
  counts, separate duplicate and invalid counts, available genres and
  languages, and details for rejected rows.

### Phase 3 processing results

**Phase 3 status: complete.**

The raw sample CSV produced **100 input records, 100 valid records, 0 rejected
records, 0 duplicate records, and 0 invalid records**. All 14 sample genres
and all 6 sample languages are represented in the generated dataset. Ratings
and other unverified metadata remain illustrative, not officially verified.

## Sample records

```csv
MOV001,Dangal,Drama|Sports,8.4,2016,"A determined father trains his daughters to challenge ""impossible"" expectations on the wrestling mat.",,Hindi,161
MOV002,3 Idiots,Comedy|Drama|Romance,8.2,2009,"Three engineering students question rigid rules, searching for purpose and friendship.",,Hindi,170
MOV003,Lagaan,Drama|Sports|Romance,8.1,2001,"A village cricket team accepts an unlikely match that could change its future.",,Hindi,224
```

The quoted samples above omit the header and are provided to illustrate the
record layout; the actual CSV uses the same column order.

## Invalid-data test fixture

`../tests/fixtures/movies-invalid.csv` is a separate fixture, not part of the
main dataset. Its intentionally problematic rows exercise duplicate IDs,
missing titles, invalid ratings and release years, inconsistent genre
capitalization, extra whitespace, missing required values, and a short row.
The automated tests process it in a temporary output directory; it is never
imported as production sample data and does not overwrite the generated
outputs.

## Phase 4 MongoDB and seeding

The Phase 4 Movie model maps cleaned records to the `movies` collection in the
`movie_recommendation` database. Its fields match `movies-cleaned.json`;
Mongoose adds `createdAt` and `updatedAt` timestamps. A unique movie ID index
is declared, along with indexes for title, genres, rating, release year, and
language.

Configure MongoDB Atlas in `backend/.env` using `backend/.env.example`. The
application does not contain Atlas credentials. Create an Atlas database user
and allow the development IP in Network Access. Keep `.env` out of version
control.

From the `backend` directory:

```bash
npm run seed:movies
npm run test:model
```

The seeder validates every cleaned record before database writes, detects
duplicate IDs in the input, initializes model indexes, and uses `updateOne`
upserts keyed by `movieId`. Unchanged records are counted as matched and
skipped; changed records are updated; new records are inserted. It does not
delete existing movies. Database operation results are used for inserted,
matched, modified, and stored-document counts.

Model validation tests run without a database connection. They verify schema
rules and index declarations, but do not prove that a unique index exists in a
live database. That requires running the seeder against Atlas.

**Phase 4 status: PASSED** (verified 2026-12-30). Atlas connected without
exposing the URI. The first seeding run inserted 100 of 100 validated dataset
records. The second run inserted 0, matched 100 unchanged movies, and modified
0. A live database query confirmed 100 stored movies, all expected IDs, no
duplicate movie IDs, and the unique `movieId_1` index. Seeding does not delete
existing records.

The Phase 3 dataset suite passed (19/19), and the model suite passed (15/15).
The API health route returned HTTP 200 with MongoDB connected, and the
frontend displayed **Backend connected**. The local sample data, ratings, and
unverified metadata remain illustrative, not official or live verified
information.

For common issues: check the URI scheme and hostname for invalid URI or DNS
errors; check Atlas Network Access for IP restrictions; and check the Atlas
database user's credentials for authentication failures. The API starts only
after connecting, while its health response reports `database.status` and
returns HTTP 503 if a previously established connection is unavailable.

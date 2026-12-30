# Movie Recommendation System

A beginner-friendly full-stack movie discovery application. The project will
grow in phases from a working React and Express foundation into a system that
searches, filters, and recommends movies from a sample dataset.

## Technology stack

- **Frontend:** React, Vite, JavaScript, Tailwind CSS, React Router DOM, Axios,
  Lucide React
- **Backend:** Node.js, Express, MongoDB, Mongoose, dotenv, cors, csv-parser,
  Nodemon
- **Tools:** Git, GitHub, Postman, Visual Studio Code

Phases 1 through 4 established the application, illustrative raw movie CSV,
repeatable dataset cleaning, and verified MongoDB model, connection, and
idempotent seeding workflow.

## Development roadmap

1. **Project initialization and folder structure — complete**
2. **Sample movie dataset creation — complete**
3. **Dataset processing, cleaning, and validation — complete**
4. **MongoDB connection, movie model, and database seeding — complete and verified**
5. **Movie search API — complete and verified**
6. **Genre classification and genre API — complete and verified**
7. **Movie filtering, sorting, and pagination — complete and verified**
8. **Backend API testing — complete and verified**
9. **Responsive frontend UI development — complete and verified**
10. **Frontend and backend integration — complete and verified**
11. Personalized multi-user recommendation platform — implemented and tested
12. Final testing and documentation — updated
13. Optional deployment

## Phase 2 dataset

The sample movie catalog is in `backend/dataset/movies.csv`; its data
limitations, column definitions, and examples are documented in
`backend/dataset/README.md`. A separate deliberately invalid fixture for Phase
3 validation exercises is in `backend/tests/fixtures/movies-invalid.csv`.
Ratings and unverified metadata are illustrative sample values, not live or
officially verified information. The source dataset does not embed movie
images; poster and backdrop enrichment through the free TMDB API is documented
below.

## Phase 3 dataset processing

The processing script reads the raw CSV without modifying it, validates the
required columns and records, normalizes IDs, genres, languages, and numeric
fields, removes repeated genres, and rejects invalid or duplicate movies.
Optional empty descriptions and poster URLs become JSON `null`. Duplicate
checks use the normalized movie ID and case-insensitive title plus release
year; only valid records are considered, so an invalid row does not reserve a
duplicate key.

The generated outputs are:

- `backend/dataset/movies-cleaned.json` — validated movie objects, with genres
  as arrays and numeric values as numbers.
- `backend/dataset/processing-report.json` — counts, available genres and
  languages, processing timestamp, and rejected rows with source row numbers
  and reasons.

Required movie values are `movieId`, `title`, `genres`, `rating`,
`releaseYear`, `language`, and `duration`. `description` and `posterUrl` are
optional. Ratings must be finite numbers from 0 to 10; years must be integers
from 1888 through the current year; durations must be positive integers.
Genre labels are normalized (including science-fiction aliases) and duplicate
labels are removed.

To process and test the dataset from the backend directory:

```bash
cd backend
npm run process:dataset
npm run test:dataset
```

The current raw dataset produced **100 valid movies, 0 rejected records, 0
duplicates, and 0 invalid records**.

## Phase 4 MongoDB and seeding

The backend uses Mongoose with the database `movie_recommendation` and the
`movies` collection. The Movie schema validates required fields, genre labels,
rating/year/duration ranges, and enables timestamps. It declares a unique
`movieId` index and indexes title, genres, rating, release year, and language.

### Configure MongoDB Atlas

1. Create an Atlas cluster and a database user with access to the project
   database. Allow the development machine's IP in Atlas Network Access.
2. Copy `backend/.env.example` to `backend/.env` if you do not already have a
   local environment file.
3. Set `MONGO_URI` in `backend/.env` to the Atlas driver connection string.
   Keep the real URI local; `.env` files are ignored by Git. The application
   selects the `movie_recommendation` database, so credentials are not
   hardcoded in source.

### Seed the movies

Run from the backend directory:

```bash
npm run seed:movies
npm run test:model
```

The seeder validates the complete cleaned JSON dataset before writing,
initializes the schema indexes, and upserts each movie by `movieId`. Existing
records with unchanged fields are counted as matched without being rewritten;
changed records are updated. The script never deletes existing records and
closes its database connection when finished.

Start the API after configuring Atlas:

```bash
npm run dev
```

The API waits for the database connection before listening. `GET /api/health`
preserves its existing `status` and `message` fields and includes
`database.status`; it returns HTTP 503 with an unhealthy status when MongoDB is
disconnected.

### Phase 4 verification status

**Phase 4 status: PASSED** (verified 2026-12-30). Atlas connected successfully
without printing the configured URI. The first seed validated and inserted all
100 dataset records; the second seed inserted 0, matched 100 unchanged records,
and modified 0. A live database check found 100 stored movies, all 100 expected
movie IDs, no duplicate movie IDs, and a unique `movieId_1` index. Neither seed
run deleted existing records.

The dataset test suite passed (19/19), and the model test suite passed (15/15).
With MongoDB connected, `GET /api/health` returned HTTP 200 with
`database.status: connected` and the configured frontend CORS origin. The
frontend loaded and displayed **Backend connected**. No credentials or
connection string were included in the verification output.

Common connection problems:

- **`MONGO_URI is not configured` or invalid:** set a valid `mongodb://` or
  `mongodb+srv://` URI in the local backend `.env`.
- **Server selection or DNS errors:** verify Atlas cluster availability,
  outbound network access, and the URI hostname.
- **IP not allowed:** add the development machine's current IP to Atlas
  Network Access.
- **Authentication failed:** verify the Atlas database user's credentials and
  URL-encode special characters in the URI; do not use an Atlas website login
  password unless it is also the database user's password.

## Phase 5 movie search API

The backend exposes MongoDB-backed movie listing, title search, and individual
movie lookup endpoints. The flow is **Express route → controller/query
validation → movie service → Mongoose**. The service uses the same search
condition for fetching results and counting matches. The error middleware
returns safe JSON errors without exposing database details or stack traces.

### Endpoints

| Request | Description |
| --- | --- |
| `GET /api/movies` | Return a sorted, paginated movie list. |
| `GET /api/movies?search=inception` | Match titles case-insensitively by substring; a complete title also matches. |
| `GET /api/movies/:id` | Look up one movie by its public `movieId`, e.g. `MOV001`. IDs are stored uppercase; lookup is case-insensitive. |

The `search` parameter is optional, trimmed, and limited to 100 characters.
Blank search behaves like a list request. Regex metacharacters are escaped so
input such as `.*` is treated literally; clients cannot supply a regular
expression or MongoDB query object.

Pagination accepts positive integer `page` and `limit` parameters. Defaults
are page `1` and limit `12`; the maximum limit is `100`. Results are sorted
deterministically by title and then movie ID. List/search responses contain
`success`, `message`, `data`, and `pagination` (`page`, `limit`, `totalMovies`,
`totalPages`, `hasNextPage`, and `hasPreviousPage`). No matches returns HTTP
200 with an empty `data` array and zero total pages. Invalid parameters return
HTTP 400, missing movie IDs return HTTP 404, and unexpected failures return a
generic HTTP 500 response.

Example requests:

```text
GET http://localhost:5000/api/movies
GET http://localhost:5000/api/movies?search=inception&page=1&limit=12
GET http://localhost:5000/api/movies?page=1&limit=5
GET http://localhost:5000/api/movies/MOV001
```

Actual Atlas-backed search response for `GET /api/movies?search=inception`
(document metadata fields omitted here):

```json
{
  "success": true,
  "message": "Movies fetched successfully",
  "data": [
    {
      "movieId": "MOV032",
      "title": "Inception",
      "genres": ["Action", "Adventure", "Sci-Fi", "Thriller"],
      "rating": 8.8,
      "releaseYear": 2010,
      "description": "A specialist assembles a team for a risky mission inside layered dreams.",
      "posterUrl": null,
      "language": "English",
      "duration": 148
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 12,
    "totalMovies": 1,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPreviousPage": false
  }
}
```

Run the isolated, mocked API tests and existing backend regression suites from
`backend`:

```bash
npm run test:search
npm run test:dataset
npm run test:model
```

The search test suite uses an injected in-memory model and does not read or
write Atlas data. Separately, read-only HTTP verification was performed
against the configured database on 2026-12-30:

- `GET /api/health`: HTTP 200; database connected.
- List: HTTP 200; 12 records on page 1, 100 total, 9 pages.
- Search for `inception`, `INCEPTION`, and `incep`: HTTP 200; each returned
  only `MOV032` (`Inception`, 2010).
- Search for `xyzabc123`: HTTP 200; empty result and zero pages.
- `page=1&limit=5`: HTTP 200; five records, 100 total, 20 pages.
- `page=0` and `limit=abc`: HTTP 400.
- Search for `%2E%2A`: HTTP 200; empty result, confirming it is literal rather
  than a wildcard.
- `GET /api/movies/MOV001`: HTTP 200; returned `Dangal` (2016).
- `GET /api/movies/MOV999999`: HTTP 404.

The mocked search suite passed (17/17), the dataset suite passed (19/19), the
model suite passed (15/15), and the frontend production build succeeded.
**Phase 5 status: PASSED.** No movie records were changed during verification.

## Phase 6 genre classification

Genre classification uses the normalized genre labels already stored on movie
documents; it does not train a model, read the CSV/JSON files, or change movie
records. The API discovers genres dynamically from MongoDB:

```text
GET /api/movies/genres
```

The static `/genres` route is registered before `/:id`, preserving movie
details lookups such as `/api/movies/MOV001`. A successful response includes
`success`, `message`, `data` (alphabetically sorted `{ genre, movieCount }`
items), and `totalGenres`. An empty collection returns HTTP 200 with an empty
array and `totalGenres: 0`.

### Aggregation and counting

The Mongoose aggregation pipeline matches array-valued genre fields, unwinds
the genres, discards non-string and blank labels, trims the remaining values,
and groups by movie document and case-insensitive genre key. Grouping uses
`$sum` and ensures repeated copies of a genre in one document do not multiply
the count. The service then applies the existing Phase 3 `normalizeGenreName`
rules and a per-movie set, so capitalization and known aliases (such as
Science Fiction / Sci-Fi) map to a single category per movie. Unsupported
labels are ignored; final counts and sorted categories are derived from the
collection rather than a hardcoded list.

Run the mocked genre API tests and all backend regression tests from
`backend`:

```bash
npm run test:genres
npm run test:search
npm run test:dataset
npm run test:model
```

### Phase 6 verification status

**Phase 6 status: PASSED** (verified 2026-12-30). The mocked genre suite passed
(11/11); the search suite passed (17/17), dataset suite (19/19), and model
suite (15/15). Tests use injected models and do not modify Atlas data.

Read-only integration checks against the 100-document Atlas collection
returned HTTP 200 for health, genres, movie list, and search; the detail route
for `MOV001` also returned HTTP 200. A separate read-only scan of the stored
movie documents independently matched all genre counts below. The API returned
14 unique alphabetically sorted genres:

| Genre | Movies |
| --- | ---: |
| Action | 33 |
| Adventure | 25 |
| Animation | 5 |
| Comedy | 31 |
| Crime | 19 |
| Drama | 74 |
| Family | 14 |
| Fantasy | 13 |
| Horror | 5 |
| Mystery | 9 |
| Romance | 18 |
| Sci-Fi | 14 |
| Sports | 4 |
| Thriller | 25 |

The live API response included `"totalGenres": 14` and these `{ "genre",
"movieCount" }` values. The existing search still returned `MOV032` (Inception,
2010), and the detail API still returned `MOV001` (Dangal, 2016). No MongoDB
documents or dataset files were written during Phase 6 verification.

## Phase 7 movie filtering, sorting, and pagination

The existing `GET /api/movies` endpoint now composes title search with optional
genre, rating, year, and language conditions. Filter validation and MongoDB
filter/sort construction live in `backend/utils/searchUtils.js`; query and
count use the same MongoDB condition in `backend/services/movieService.js`.
Genres and languages follow the Phase 3 normalization rules. Genres use OR
matching by default; `genreMatch=all` requires every selected genre.

| Query parameter | Behavior |
| --- | --- |
| `genre=Action,Adventure` | One or more genres; default matching is any selected genre. |
| `genreMatch=any\|all` | Select OR or AND behavior for multiple genres. |
| `minRating`, `maxRating` | Inclusive rating bounds from 0 to 10. |
| `year` | Exact release year. |
| `minYear`, `maxYear` | Inclusive release-year bounds. |
| `language` | Match one normalized language label. |
| `sort` | `rating_desc`, `rating_asc`, `year_desc`, `year_asc`, `title_asc`, or `title_desc`. |
| `page`, `limit` | Positive integers; defaults are 1 and 12, maximum limit is 100. |
| `search` | Existing case-insensitive, partial title search; combines with filters. |

All query values are validated, unknown parameters and non-string labels are
rejected, and users cannot pass MongoDB operators. Ordering is deterministic:
the selected sort field is tied by `movieId`. The pagination response retains
the existing `page`, `limit`, `totalMovies`, `totalPages`, `hasNextPage`, and
`hasPreviousPage` fields.

The dynamic options endpoint is:

```text
GET /api/movies/filters
```

It returns normalized genre and language choices plus minimum/maximum release
year and rating values derived from MongoDB. It is read-only and does not use
the dataset files. An empty collection returns empty option lists and `null`
ranges. The existing `GET /api/movies/genres` endpoint supplies per-genre movie
counts for the homepage.

Examples:

```text
GET /api/movies?genre=Action%2CAdventure&genreMatch=all&minRating=8
GET /api/movies?minYear=2000&maxYear=2020&language=English&sort=year_desc
GET /api/movies?search=inception&genre=Adventure&page=1&limit=12
GET /api/movies?sort=rating_desc&page=2&limit=12
```

Actual read-only response for
`GET /api/movies?genre=Action&minRating=8&limit=3` (non-essential document
fields omitted):

```json
{
  "success": true,
  "message": "Movies fetched successfully",
  "data": [
    {
      "movieId": "MOV061",
      "title": "Anniyan",
      "rating": 8.3,
      "releaseYear": 2005,
      "genres": ["Action", "Crime", "Drama", "Thriller"]
    },
    {
      "movieId": "MOV069",
      "title": "Asuran",
      "rating": 8.4,
      "releaseYear": 2019,
      "genres": ["Action", "Drama"]
    },
    {
      "movieId": "MOV072",
      "title": "Baahubali 2: The Conclusion",
      "rating": 8.2,
      "releaseYear": 2017,
      "genres": ["Action", "Adventure", "Drama", "Fantasy"]
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 3,
    "totalMovies": 22,
    "totalPages": 8,
    "hasNextPage": true,
    "hasPreviousPage": false
  }
}
```

## Phases 8–10 API testing and frontend integration

The Postman v2.1 collection is
`backend/postman/Movie Recommendation System.postman_collection.json`. It uses
a configurable `baseUrl` (default `http://localhost:5000`) and contains
read-only requests for health, list/search/details, genres, filter options,
genre/rating/year/language filters, all supported sorts, pagination, and
invalid-input examples. No secrets are stored in the collection.

The React app now has a responsive home page with live genre counts, top-rated
and recent catalog sections, a filterable Explore page, and movie-detail
pages. Search is debounced and URL-synchronized. Genre, rating, year,
language, sorting, and pagination controls call the Express API and render
loading, error, empty, and result states. Poster URLs are used only when
present in the movie record; otherwise cards show a local styled placeholder.
The Recommendations page is deliberately informational; Phase 11's
recommendation logic has not been started.

### Run tests and build

From the repository root:

```bash
npm run test:all --workspace backend
npm run test:api --workspace backend
npm run test:filters --workspace backend
npm test --workspace frontend
npm run build
```

`test:all` includes the dataset, model, search, genre, filter, and health
checks. Backend API suites use injected/mock models and do not modify the
production database. The independent Atlas integration checks below used only
read operations.

### Phase 7–10 verification results

**Phases 7–10 status: PASSED** (verified 2026-12-30).

| Check | Actual result |
| --- | --- |
| Backend aggregate test command | `npm run test:all`: 80/80 passed. |
| Dedicated API suite | `npm run test:api`: 46/46 passed. |
| Dedicated filtering suite | `npm run test:filters`: 17/17 passed. |
| Frontend query-state tests | `npm test --workspace frontend`: 3/3 passed. |
| Production frontend build | `npm run build`: passed; Vite built the production bundle. |
| Postman collection | JSON parsed successfully as a collection document. |
| Atlas health and data size | HTTP 200, database connected; 100 movies before and after the read-only checks. |
| Dynamic filter options | HTTP 200; options matched an independent MongoDB scan: 14 genres, 6 languages, years 1975–2024, ratings 5.8–9.3. |
| Genre statistics | All 14 genre counts matched the independent read-only scan (see Phase 6 table). |
| Genre/rating/year/language and combined conditions | Actual API counts and returned values matched independent MongoDB queries; both multi-genre OR and AND behavior passed. |
| Sorting and pagination | All six sort orders matched independent MongoDB sort queries; page 2 / limit 5 matched the expected records and metadata (`100` total, `20` pages). |
| Validation and existing routes | Invalid page and sort returned HTTP 400; search for `inception` returned `MOV032`; `MOV001` details returned HTTP 200; `MOV999999` returned HTTP 404. |
| Browser integration | At 1280×900 and 390×844, verified the live home/catalog, search for Inception, Action filtering, movie details, responsive filter controls, and page navigation. |

The live catalog comparisons were read-only. The movie document count remained
100; no database records were inserted, updated, deleted, or reseeded during
Phases 7–10 verification.

## Personalized multi-user platform

The application now supports account-based movie preferences, private activity
and watchlists, rule-based recommendations, and similar-movie suggestions.
Guests can still browse, search, filter, and view public movie details. No
personalized movie lists or user records are hardcoded in the frontend.

### Architecture and collections

```text
frontend/src/
  context/AuthContext.jsx
  components/                 Auth, preference, protected-route, and movie UI
  pages/                      Home, login, register, onboarding, profile,
                              recommendations, watchlist, movies, details
  services/api.js             Credentialed Axios API and CSRF handling
backend/
  models/                     Movie, User, UserInteraction, WatchlistEntry
  routes/                     Movie, auth, user, recommendation routes
  controllers/                HTTP input/output boundaries
  services/                   MongoDB access and recommendation logic
  middleware/                 Authentication, CSRF, rate limits, safe errors
```

| Collection | Purpose | Important indexes |
| --- | --- | --- |
| `movies` | Existing catalog; unchanged by this feature. | Existing movie indexes. |
| `users` | Normalized email, bcrypt password hash, preferences, onboarding state. | Unique email. |
| `user_interactions` | One per user/movie; reaction and most recent detail-view timestamp. | Unique `{ userId, movieId }`; user/reaction and user/view-time indexes. |
| `watchlists` | User-owned saved movie IDs and timestamps. | Unique `{ userId, movieId }`; user/date index. |

The session's user ID comes only from the verified JWT in the HttpOnly cookie.
Private endpoints do not accept a client-supplied user ID. A detail-page view is
stored as a single per-user/per-movie record and is labelled as a view, not a
completed watch; refreshing the page updates its timestamp rather than
incrementing a view counter.

### Authentication and onboarding

Registration normalizes email addresses and hashes passwords with bcryptjs
(12 rounds). The JWT is signed using `JWT_SECRET`, expires after seven days,
and is sent only as the `mrs_session` HttpOnly cookie. It is never returned in
JSON or stored in browser local storage. Register, login, logout, and other
write requests use a double-submit CSRF token (`mrs_csrf` cookie plus
`X-CSRF-Token` header); credentialed CORS accepts only configured frontend
origins. Failed authentication requests are rate limited.

After registration, users choose genres, languages, and a minimum rating.
Available genres and languages are loaded from the existing MongoDB movie
collection and validated again by the API. Preferences and later activity are
stored separately per authenticated user. Guests continue to use the existing
public catalog routes.

### Recommendation behavior

`GET /api/recommendations/personalized` and `POST /api/recommendations` return
actual movie documents, a `matchScore` from 0 to 100, `matchedGenres`, and
human-readable `reasons`. The score is a heuristic match score, **not** a
probability and **not** a trained machine-learning prediction.

| Factor | Weight | Normalized behavior |
| --- | ---: | --- |
| Preferred genres | 40% | Fraction of selected genres matched by the movie. |
| Movie rating | 20% | Rating divided by 10. |
| Preferred language | 15% | Match or non-match against selected languages. |
| Activity affinity | 25% | Similarity to liked, disliked, saved, and recent-viewed movies. |

Each factor is in `[0, 1]`; the final score divides by the weights that apply
to the user's data. With no activity history, the activity weight is
redistributed across the available preference and rating factors. Likes carry
more influence than saved movies, and saved movies more than passive detail
views. A disliked movie is excluded. The user's minimum rating is applied as a
hard filter. With no preferences, top-rated catalog movies are clearly marked
as a fallback; if no movies satisfy the minimum rating, the response is empty
and indicates that preferences may be adjusted. Ties are deterministic.

Similar movies use overlapping genres, rating distance, and language. The
current movie is excluded. Homepage sections use the user's actual preferences
and activity; empty or irrelevant personalized sections are omitted. Preference
and interaction changes refresh account recommendations without a full page
reload.

### API endpoints

All endpoints are under `/api`. `:movieId` uses the public `MOV001` identifier
format.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/auth/csrf` | Public | Issue the CSRF cookie and token. |
| `POST` | `/auth/register` | Public + CSRF | Create account and session. |
| `POST` | `/auth/login` | Public + CSRF | Create session. |
| `POST` | `/auth/logout` | CSRF | Clear session and CSRF cookies. |
| `GET` | `/auth/me` | Authenticated | Get safe current-user profile. |
| `GET` / `PUT` | `/users/preferences` | Authenticated; PUT + CSRF | Read/update genres, languages, minimum rating and onboarding state. |
| `GET` | `/users/activity` | Authenticated | Read this user's reactions and recently viewed movies. |
| `POST` | `/users/activity/:movieId/view` | Authenticated + CSRF | Record an idempotent movie detail view. |
| `DELETE` | `/users/activity/views` | Authenticated + CSRF | Clear browsing history while retaining likes/dislikes. |
| `PUT` / `DELETE` | `/users/interactions/:movieId` | Authenticated + CSRF | Set `action` to `like`/`dislike`, or remove the reaction. |
| `GET` | `/users/watchlist` | Authenticated | List this user's saved movies. |
| `PUT` / `DELETE` | `/users/watchlist/:movieId` | Authenticated + CSRF | Add/remove one movie; duplicate adds are idempotent. |
| `GET` | `/recommendations/personalized?limit=12` | Authenticated | Get ranked personalized suggestions. |
| `POST` | `/recommendations` | Authenticated + CSRF | Get suggestions with optional `{ "limit": 12 }`. |
| `GET` | `/movies/:movieId/similar` | Public | Get ranked similar movies, excluding the source movie. |
| `GET` | `/movies`, `/movies/genres`, `/movies/filters`, `/movies/:movieId` | Public | Existing list, search, filter, genre, and details APIs. |

All write requests require the CSRF cookie and matching `X-CSRF-Token` header.
User identity is derived from the signed cookie. Inputs are validated, private
user data is scoped to the authenticated user, and unexpected database errors
return a generic response without stack traces. Password hashes, JWTs, and
MongoDB credentials are not included in API responses or logs.

### Frontend pages and dynamic sections

The application now includes public Home/Explore/Movie Details pages plus
Login, Register, Preference Onboarding, Recommendations, My Watchlist, and
Profile. The authenticated homepage can show Recommended for You, preference
genre/language sections, similar-to-liked movies, recently viewed movies, and
the user's watchlist, alongside clearly global top-rated and recent catalog
sections. Guests see public catalog content and sign-in prompts. Missing poster
artwork continues to use the local placeholder.

## TMDB artwork integration

The backend uses the official TMDB API v3 with Bearer authentication. The
access token is read only from `backend/.env` as
`TMDB_READ_ACCESS_TOKEN`; it is never sent to or included in frontend code,
reports, or logs. Add the token to the local file (the example contains an
empty value) and keep that file private and ignored by Git.

### Matching and safe enrichment

The enrichment utility reads existing movie documents from MongoDB and calls
TMDB's movie search, image configuration, and alternative-title endpoints.
Matching uses normalized title, exact release year, original title when
available, and original language. Romanized/localized matches require TMDB
alternative-title evidence or a unique exact-year/original-language result.
Search pagination is bounded; incomplete or conflicting results are marked
ambiguous rather than selected by result order. Unmatched and ambiguous entries
are reported separately.

The dry run does not write to MongoDB. Applying a reviewed plan performs only
`updateOne` operations by the existing unique `movieId` and allowlists the
`tmdbId`, `posterUrl`, and `backdropUrl` fields. It does not upsert, reseed,
insert, delete, or change genres, ratings, movie IDs, user accounts,
preferences, interactions, or watchlists. Existing valid artwork is kept
unless refresh is explicitly requested.

From the repository root:

```bash
npm run enrich:movies:dry-run
npm run enrich:movies
```

**The update command is approval-gated and has not been run.** Review the
read-only dry-run results and approve before running `npm run enrich:movies`.
To deliberately refresh existing image metadata after approval, run from
`backend`:

```bash
npm run enrich:movies -- --refresh
```

The dry-run result is written locally to the ignored file
`backend/reports/tmdb-enrichment-dry-run.json`.

### Image and attribution behavior

The stored movie-card `posterUrl` uses TMDB's configured `w500` size;
thumbnail components request `w342`, and the cinematic hero uses the configured
`w1280` backdrop. Available sizes are selected from TMDB's image configuration.
Posters retain a 2:3 aspect ratio, noncritical images lazy-load, and missing or
broken image URLs use the existing branded placeholder. The active hero uses
the movie's actual backdrop and poster and continues to synchronize title,
description, rating, genres, and thumbnail selection.

TMDB attribution appears on the separate accessible Credits page with an
approved TMDB logo and the required notice:

> This product uses the TMDB API but is not endorsed or certified by TMDB.

See the official [TMDB Logos & Attribution](https://www.themoviedb.org/about/logos-attribution)
guidance.

### Actual TMDB verification (read-only)

The configured token successfully authenticated TMDB configuration, movie
search, and alternative-title requests. The read-only dry run inspected all
100 Atlas movie documents. It found 96 uniquely verified matches: 62 exact
normalized title/year matches, 33 unique localized-title/year/language
matches, and 1 exact title/year match resolved by original language.
There are TMDB posters for 96 matches and backdrops for 95; `Gaalipata` has no
backdrop path. The two unmatched records are `Queen` (dataset year 2013 versus
TMDB's matching Hindi title listed as 2014) and `The Great Indian Kitchen`
(the returned TMDB records list 2022 and 2023, not dataset year 2021). The two
ambiguous records are `Kahaani` (two Hindi candidates for 2012) and `Dia`
(candidate search results were truncated at the configured page bound).

TMDB-generated poster and backdrop URLs were rendered in the browser with
isolated fixture data: card/hero posters loaded at `w500`, thumbnail posters at
`w342`, and the active hero backdrop at `w1280`; changing the featured movie
updated its title, poster, backdrop, and active thumbnail together. The
approved TMDB logo loaded. At 1280×900 and 390×844, there was no horizontal
overflow. The only browser console error was the expected HTTP 401 for a guest
session check; no frontend runtime exception was observed.

After the dry run, an independent read-only Atlas check still found 100 movie
documents and zero non-null `tmdbId`, `posterUrl`, or `backdropUrl` fields.
The dry-run report recorded zero database write operations. No actual
enrichment command has been executed. All 191 generated poster/backdrop URLs
passed an HTTP HEAD check (200). A browser fixture also simulated a broken
poster response; the shared component displayed its branded fallback.

The backend suite passed (117/117), including the focused TMDB integration
tests; the frontend suite passed (10/10), including guest/authenticated hero
source selection. ESLint, `git diff --check`, and the
production Vite build also passed. All fixture-based browser tests used
isolated response data and made no MongoDB writes.

### Environment and local startup

Keep real values in ignored local `.env` files; the checked-in examples contain
no credentials. Configure `backend/.env` with `MONGO_URI` and generate a unique
JWT secret (do not use the empty example value):

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Set the generated value as `JWT_SECRET` in the local backend environment; it
must contain at least 32 bytes. Other backend settings:

| Variable | Purpose |
| --- | --- |
| `CLIENT_URL` | Existing single frontend origin; retained for compatibility. |
| `CLIENT_URLS` | Comma-separated exact origins allowed by credentialed CORS and CSRF checks. |
| `COOKIE_SAME_SITE` | `lax` by default; use `none` only with HTTPS and `COOKIE_SECURE=true`. |
| `COOKIE_SECURE` | Enables the Secure cookie flag; production mode forces it on. |
| `COOKIE_DOMAIN` | Optional cookie domain; leave unset when using the same-origin Vercel API proxy. |
| `TRUST_PROXY` | Set to `true` behind the trusted Render reverse proxy. |
| `VITE_API_URL` | Optional frontend API URL; leave unset/empty to use same-origin API paths in production. |
| `VITE_DEV_API_TARGET` | Optional Vite proxy target; defaults to `http://localhost:5000`. |

Start locally from the repository root:

```bash
npm install
npm run dev
```

Or use `npm run dev:backend` and `npm run dev:frontend`. The Vite development
proxy keeps local API calls same-origin.

## Production deployment: Vercel + Render

Deployment configuration is prepared in the root [`vercel.json`](./vercel.json)
and [`render.yaml`](./render.yaml). These files do not deploy the application;
create the Render service from the Blueprint and import the project into Vercel
when you are ready.

### Render backend

Create a Render Blueprint from the repository root. The service is configured
with:

| Setting | Value |
| --- | --- |
| Root directory | `.` |
| Build command | `npm ci --omit=dev` |
| Start command | `npm run start --workspace backend` |
| Health check path | `/api/health` |
| Runtime | Node.js `22.18.0` |

Render supplies `PORT`; do not set it manually. Enter these values in Render's
environment settings and mark credentials as secret:

| Variable | Production value |
| --- | --- |
| `MONGO_URI` | MongoDB Atlas connection string for the `movie_recommendation` database. |
| `JWT_SECRET` | Unique random secret of at least 32 bytes. |
| `TMDB_READ_ACCESS_TOKEN` | TMDB read access token; backend only, never a Vercel variable. |
| `CLIENT_URL` | Exact canonical Vercel origin, for example `https://<your-app>.vercel.app`. |
| `CLIENT_URLS` | Comma-separated exact Vercel origins used by the app, including any custom domain. |
| `NODE_ENV` | `production` (set by the Blueprint). |
| `TRUST_PROXY` | `true` (set by the Blueprint). |
| `COOKIE_SECURE` | `true` (set by the Blueprint). |
| `COOKIE_SAME_SITE` | `lax` (set by the Blueprint). |

The Blueprint marks `MONGO_URI`, `JWT_SECRET`, `TMDB_READ_ACCESS_TOKEN`,
`CLIENT_URL`, and `CLIENT_URLS` as operator-supplied values (`sync: false`).
Keep `COOKIE_DOMAIN` unset: the browser accesses `/api` on the Vercel origin,
so authentication cookies remain host-only and same-origin. Set `CLIENT_URL`
and `CLIENT_URLS` to exact origins without wildcards. Configure Atlas Network
Access for the Render service's outbound IP ranges for its selected region and
plan; do not open Atlas to all IP addresses.

### Vercel frontend

Import the repository with the project root as the Vercel root directory. The
checked-in configuration sets:

| Setting | Value |
| --- | --- |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `frontend/dist` |
| Frontend API base URL | Unset/empty (`VITE_API_URL`); requests use same-origin `/api` paths. |

`vercel.json` proxies `/api/*` to
`https://movie-recommendation-system-api.onrender.com/api/*`, adds a no-store
cache policy to API responses, and routes client-side React Router URLs to
`/index.html`. The Render Blueprint service name is aligned with this hostname.
After creating the service, confirm its assigned Render URL; if it differs,
change the API rewrite destination in `vercel.json` to that exact URL before
deploying Vercel. Do not set `VITE_API_URL` to a Render URL, since that bypasses
the same-origin proxy and changes cookie/CORS behavior.

### Deployment commands and readiness

The production commands are:

```bash
# Vercel build (from the repository root)
npm ci
npm run build

# Render build and start (from the repository root)
npm ci --omit=dev
npm run start --workspace backend
```

After deployment, verify `https://<render-host>/api/health` and the proxied
`https://<your-app>.vercel.app/api/health` both return HTTP 200 with MongoDB
connected. Then test registration, login, logout, and protected routes in a
browser on the deployed Vercel origin. No production service has been deployed
or production environment values have been entered as part of this preparation.

### Current pre-deployment verification (2026-12-30)

| Check | Result | Actual outcome |
| --- | --- | --- |
| Local backend settings | PASS | MongoDB Atlas URI, JWT secret strength, TMDB token, and frontend origin were confirmed present without printing values. The local process is not running in production mode. |
| Atlas health | PASS | `GET /api/health` returned HTTP 200 with MongoDB connected. |
| TMDB read-only check | PASS | Dry run inspected 100 existing movies: 96 unique matches, 96 posters, 95 backdrops, 2 unmatched, 2 ambiguous, 0 failures, and 0 database write operations. |
| Personalized response caching | PASS | Guest request to `/api/recommendations` returned expected HTTP 401 with `Cache-Control: no-store`. |
| Production frontend bundle | PASS | Build completed with an empty `VITE_API_URL`; the application Axios client uses same-origin requests. No `localhost:5000` API target or backend credential marker was found in the bundle. |
| Git environment-file check | PASS | Local backend/frontend `.env` files are ignored, no non-example env files are tracked, and the history scan found no matches for the checked common credential patterns. |
| Vercel/Render configuration | PREPARED | Vercel JSON checks confirmed the API rewrite, SPA fallback, and API no-store header. Render settings are in `render.yaml`; confirm the actual Render-assigned hostname matches the rewrite before deployment. |
| Production deployment verification | BLOCKED | No Vercel or Render service/domain has been created and production environment values have not been entered. Deployment and production browser auth checks remain pending. |

### Testing and actual verification

Run the complete checks from the repository root:

```bash
npm run test:all --workspace backend
npm test --workspace frontend
npm run lint
npm run build
npm audit --audit-level=low
```

`backend/tests/personalization.test.js` uses `mongodb-memory-server` and a
random per-process JWT secret. Its users and fixture movies exist only in an
ephemeral isolated MongoDB database; it does not read, connect to, or write to
Atlas. The integration suite checks preference and activity isolation,
recommendation changes, dislikes, watchlists, detail views, and similar movies.

**Final verification: PASS** (2026-12-30), with deployment intentionally not
performed.

| Area | Status | Actual result |
| --- | --- | --- |
| Backend configuration and Atlas | PASS | `MONGO_URI` and a valid-length `JWT_SECRET` were checked without displaying values. `GET /api/health` reported connected; catalog checks found 100 movies. All Atlas verification requests were read-only; no user or movie records were changed. |
| Search, genres, filters, sorting, pagination | PASS | Live requests confirmed title search, 14 unique alphabetized genres with counts matching independent read-only checks, combined filters, rating sorting, pagination, movie details, and similar movies. |
| Authentication and cookies | PASS | In the browser against an isolated memory database, registration returned 201, login and logout returned 200, protected routes redirected guests, the session cookie was HttpOnly/SameSite=Lax, and logout expired the session cookie. The configured local JWT secret was used without printing its value. |
| Two-user personalization and privacy | PASS | Separate Action/Sci-Fi + English and Comedy/Drama + Hindi accounts received different recommendations. Changing the second account to Action/Sci-Fi + English changed its top picks from `3 Idiots`, `Barfi!`, and `Munna Bhai M.B.B.S.` to `Inception`, `The Matrix`, and `Spider-Man: Into the Spider-Verse`. The second account had no access to the first account's watchlist or activity. |
| Likes, dislikes, watchlist, history, similar movies | PASS | Browser checks saved a like, a dislike, and a watchlist item; verified them in profile/watchlist; showed similar movies; and cleared browsing history while preserving reactions. |
| Frontend and responsive behavior | PASS | Home, Explore/search/filter, recommendations, details, login/register, profile, watchlist, protected redirects, and not-found routes were exercised. Mobile (390×844) and desktop (1280×900) navigation worked with no horizontal overflow. No uncaught JavaScript errors were observed; guest `GET /api/auth/me` 401 responses are expected. |
| Automated checks | PASS | Latest run: backend 117/117 tests and frontend 10/10 tests; ESLint and production build passed. The previous `npm audit --audit-level=low` run found 0 vulnerabilities. The Postman v2.1 collection parsed and contains 45 requests. |
| Secrets in Git | PASS | Local `.env` files are ignored and untracked; no credential values were printed or added to the README. |
| Deployment | BLOCKED / NOT RUN | Configuration is prepared, but actual service domains and production environment settings remain unverified; no deployment or paid-resource creation was performed. |

The browser account and preference writes were made only against an ephemeral
MongoDB instance loaded from the sample catalog. Atlas remained read-only
throughout verification. The automated suite's authentication tests use a
random test secret; the separate browser flow used the configured local secret.

The verification machine ran Node.js v22.14.0. Tests, lint, and build passed,
but locked transitive lint-cache dependencies `hashery@3.0.6` and
`hookified@3.3.1` declare a Node.js >=22.18 engine requirement. Use Node.js
22.18+ for a warning-free full development toolchain.

### Known limitations and responsibility status

- The sample catalog contains 100 illustrative movies, so suggestions are
  limited by its size and metadata quality.
- Recommendation scores are heuristic, not predictions; there is no trained
  model, popularity signal, password reset, refresh-token rotation, or
  server-side token revocation. Logout clears the browser cookie; a copied JWT
  remains valid only until its seven-day expiry.
- The default rate limiter uses per-process memory. Use a shared store when
  running multiple backend instances.
- Production deployment, custom domains, Vercel rewrites, and Render
  environment variables still require operator configuration. The Vercel and
  Render configuration files are prepared, but the assigned Render hostname
  and production environment values must be confirmed before go-live; no
  application was published and no paid resources were created.

**Intern 1 responsibilities:** dataset processing, movie search, genre
classification, and movie filtering remain complete; these catalog features
were preserved. Multi-user personalization was added without changing the
existing movie dataset.

## Prerequisites

- Node.js 22.18+ for the complete development toolchain (see the engine note above)
- npm
- Git

## Getting started

1. Install dependencies from the project root:

   ```bash
   npm install
   ```

2. Copy the environment examples if you do not already have local environment
   files, then configure them:

   ```text
   backend/.env.example  -> backend/.env
   frontend/.env.example -> frontend/.env
   ```

   Set `MONGO_URI` and a generated `JWT_SECRET` in `backend/.env` before
   enabling registration/login. Keep both values private. The frontend's
   `VITE_API_URL` may be empty when using the local Vite proxy; configure
   `CLIENT_URL`/`CLIENT_URLS` with the frontend origin.

3. Start both applications from the project root:

   ```bash
   npm run dev
   ```

   - Frontend: <http://localhost:5173>
   - Backend health check: <http://localhost:5000/api/health>

   To start one application independently, use `npm run dev:frontend` or
   `npm run dev:backend`.

4. Create a production frontend build with:

   ```bash
   npm run build
   ```

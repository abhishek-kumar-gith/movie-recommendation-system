# Sample movie dataset

## Purpose

`movies.csv` is a small, local sample dataset for later movie-data processing,
validation, search, filtering, and recommendation exercises. It is data only;
it does not connect to MongoDB or power an API in this phase.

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

## Sample records

```csv
MOV001,Dangal,Drama|Sports,8.4,2016,"A determined father trains his daughters to challenge ""impossible"" expectations on the wrestling mat.",,Hindi,161
MOV002,3 Idiots,Comedy|Drama|Romance,8.2,2009,"Three engineering students question rigid rules, searching for purpose and friendship.",,Hindi,170
MOV003,Lagaan,Drama|Sports|Romance,8.1,2001,"A village cricket team accepts an unlikely match that could change its future.",,Hindi,224
```

The quoted samples above omit the header and are provided to illustrate the
record layout; the actual CSV uses the same column order.

## Invalid-data test fixture

`../tests/fixtures/movies-invalid.csv` is a separate Phase 3 fixture, not part
of the main dataset. Its deliberately malformed records include duplicate
IDs, a missing title, invalid ratings and release years, inconsistent genre
capitalization, extra whitespace, and missing required values or columns.
Use it to exercise future cleaning and validation behavior; do not import it
as production sample data.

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

Phase 1 established the application foundation. Phase 2 adds the illustrative
movie CSV at `backend/dataset/movies.csv`; the data is not yet processed,
validated by an application script, or connected to MongoDB.

## Development roadmap

1. **Project initialization and folder structure — complete**
2. **Sample movie dataset creation — complete**
3. Dataset processing, cleaning, and validation
4. MongoDB connection, movie model, and database seeding
5. Movie search API
6. Genre classification and genre API
7. Movie filtering, sorting, and pagination
8. Backend API testing
9. Responsive frontend UI development
10. Frontend and backend integration
11. Basic content-based recommendation system
12. Final testing and documentation
13. Optional deployment

## Phase 2 dataset

The sample movie catalog is in `backend/dataset/movies.csv`; its data
limitations, column definitions, and examples are documented in
`backend/dataset/README.md`. A separate deliberately invalid fixture for Phase
3 validation exercises is in `backend/tests/fixtures/movies-invalid.csv`.
Ratings and unverified metadata are illustrative sample values, not live or
officially verified information. No movie images or paid APIs are used.

## Prerequisites

- Node.js 20.19+ or 22.12+
- npm
- Git

## Getting started

1. Install dependencies from the project root:

   ```bash
   npm install
   ```

2. Copy the environment examples and adjust values if needed:

   ```text
   backend/.env.example  -> backend/.env
   frontend/.env.example -> frontend/.env
   ```

   The defaults work for local development. The frontend's `VITE_API_URL`
   should point to the backend, and the backend's `CLIENT_URL` should point to
   the frontend.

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

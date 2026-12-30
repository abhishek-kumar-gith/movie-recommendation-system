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

MongoDB and movie data are not connected or created in Phase 1.

## Development roadmap

1. Project initialization and folder structure
2. Sample movie dataset creation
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

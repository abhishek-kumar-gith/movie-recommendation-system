import { AnimatePresence, motion } from 'framer-motion';
import MovieCard from './MovieCard.jsx';

export default function MovieGrid({ movies }) {
  return (
    <motion.div
      layout
      className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
    >
      <AnimatePresence mode="popLayout">
        {movies.map((movie) => (
          <motion.div
            key={movie.movieId}
            layout
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.24 }}
            className="min-w-0"
          >
            <MovieCard movie={movie} />
          </motion.div>
        ))}
      </AnimatePresence>
    </motion.div>
  );
}

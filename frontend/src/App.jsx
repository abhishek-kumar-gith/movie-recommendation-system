import { lazy, Suspense } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Route, Routes, useLocation } from 'react-router-dom';
import Footer from './components/Footer.jsx';
import Navbar from './components/Navbar.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

const Home = lazy(() => import('./pages/Home.jsx'));
const ExploreMovies = lazy(() => import('./pages/ExploreMovies.jsx'));
const MovieDetails = lazy(() => import('./pages/MovieDetails.jsx'));
const Recommendations = lazy(() => import('./pages/Recommendations.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const PreferenceOnboarding = lazy(() => import('./pages/PreferenceOnboarding.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Watchlist = lazy(() => import('./pages/Watchlist.jsx'));
const AboutCredits = lazy(() => import('./pages/AboutCredits.jsx'));
const Credits = lazy(() => import('./pages/Credits.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

export default function App() {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="flex min-h-screen flex-col bg-[#08090b]">
      <ScrollToTop />
      <Navbar />
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={location.pathname}
          initial={shouldReduceMotion ? false : { opacity: 0, y: 7 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
          className="flex-1"
        >
          <Suspense
            fallback={
              <div role="status" className="mx-auto max-w-[1400px] px-5 py-16 text-sm text-slate-400 sm:px-8">
                Loading page…
              </div>
            }
          >
            <Routes location={location}>
              <Route path="/" element={<Home />} />
              <Route path="/movies" element={<ExploreMovies />} />
              <Route path="/movies/:movieId" element={<MovieDetails />} />
              <Route path="/recommendations" element={<Recommendations />} />
              <Route path="/about" element={<AboutCredits />} />
              <Route path="/credits" element={<Credits />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route element={<ProtectedRoute allowIncompleteOnboarding />}>
                <Route path="/onboarding" element={<PreferenceOnboarding />} />
              </Route>
              <Route element={<ProtectedRoute />}>
                <Route path="/profile" element={<Profile />} />
                <Route path="/watchlist" element={<Watchlist />} />
                <Route path="/recommendations/personalized" element={<Recommendations />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </motion.main>
      </AnimatePresence>
      <Footer />
    </div>
  );
}

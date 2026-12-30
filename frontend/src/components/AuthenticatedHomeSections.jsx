import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import {
  getActivity,
  getMovies,
  getPersonalizedRecommendations,
  getSimilarMovies,
  getWatchlist,
} from '../services/api.js';
import ErrorMessage from './ErrorMessage.jsx';
import LoadingSkeleton from './LoadingSkeleton.jsx';
import PersonalizedMovieSection from './PersonalizedMovieSection.jsx';

const EMPTY_COLLECTIONS = {
  recommendations: null,
  genreMovies: [],
  languageMovies: [],
  likedSimilarMovies: [],
  recentlyViewed: [],
  watchlist: [],
};

export default function AuthenticatedHomeSections() {
  const { user, personalizationVersion } = useAuth();
  const [collections, setCollections] = useState(EMPTY_COLLECTIONS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const preferences = user.preferences;
    const genreRequest = preferences.favoriteGenres.length
      ? getMovies(
          { genre: preferences.favoriteGenres.join(','), limit: 6 },
          controller.signal,
        )
      : Promise.resolve({ movies: [] });
    const languageRequest = preferences.preferredLanguages.length
      ? Promise.all(
          preferences.preferredLanguages.map((language) =>
            getMovies({ language, limit: 4 }, controller.signal),
          ),
        ).then((results) => ({
          movies: [
            ...new Map(
              results.flatMap(({ movies }) =>
                movies.map((movie) => [movie.movieId, movie]),
              ),
            ).values(),
          ].slice(0, 8),
        }))
      : Promise.resolve({ movies: [] });

    Promise.all([
      getPersonalizedRecommendations(8, controller.signal),
      getActivity(controller.signal),
      getWatchlist(controller.signal),
      genreRequest,
      languageRequest,
    ])
      .then(async ([recommendations, activity, watchlist, genreResults, languageResults]) => {
        let likedSimilarMovies = [];
        const likedIds = activity.interactions
          .filter((interaction) => interaction.action === 'like')
          .slice(0, 4)
          .map((interaction) => interaction.movieId);
        if (likedIds.length) {
          const similar = await Promise.all(
            likedIds.map((movieId) => getSimilarMovies(movieId, controller.signal)),
          );
          likedSimilarMovies = [
            ...new Map(
              similar
                .flat()
                .filter((item) => !likedIds.includes(item.movie.movieId))
                .map((item) => [item.movie.movieId, item]),
            ).values(),
          ].slice(0, 8);
        }
        if (!controller.signal.aborted) {
          setCollections({
            recommendations,
            genreMovies: genreResults.movies,
            languageMovies: languageResults.movies,
            likedSimilarMovies,
            recentlyViewed: activity.recentlyViewed,
            watchlist,
          });
          setError('');
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [user, personalizationVersion]);

  if (loading) {
    return (
      <section className="space-y-12">
        <LoadingSkeleton count={4} />
      </section>
    );
  }

  const recommendations = collections.recommendations;
  const genreLabel = user.preferences.favoriteGenres.join(', ');
  const languageLabel = user.preferences.preferredLanguages.join(', ');

  return (
    <section className="space-y-14">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">
            Your personal movie compass
          </p>
          <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
            Welcome back, {user.name.split(' ')[0]}
          </h2>
        </div>
        <Link to="/profile" className="text-sm font-medium text-[#ff9188] hover:text-white">
          Update your preferences
        </Link>
      </div>
      {error && <ErrorMessage message={error} />}
      {recommendations?.fallback && (
        <p className="rounded-xl border border-[#f6bd4b]/20 bg-[#f6bd4b]/[0.06] px-4 py-3 text-sm text-amber-100">
          {recommendations.message}{' '}
          <Link to="/profile" className="font-semibold underline">Set preferences</Link>
        </p>
      )}
      <PersonalizedMovieSection
        eyebrow={recommendations?.fallback ? 'Global catalog picks' : 'Picked for you'}
        title={recommendations?.fallback ? 'Top-rated movies to get started' : 'Recommended for You'}
        items={recommendations?.data ?? []}
      />
      {genreLabel && (
        <PersonalizedMovieSection
          eyebrow="Based on your preferences"
          title={`Because You Like ${genreLabel}`}
          items={collections.genreMovies}
        />
      )}
      {languageLabel && (
        <PersonalizedMovieSection
          eyebrow="Your preferred languages"
          title={`Movies in ${languageLabel}`}
          items={collections.languageMovies}
        />
      )}
      <PersonalizedMovieSection
        eyebrow="Based on your likes"
        title="Similar to Movies You Liked"
        items={collections.likedSimilarMovies}
      />
      <PersonalizedMovieSection
        eyebrow="Your recent activity"
        title="Recently Viewed Movies"
        items={collections.recentlyViewed}
      />
      <PersonalizedMovieSection
        eyebrow="Saved for later"
        title="Your Watchlist"
        items={collections.watchlist}
      />
    </section>
  );
}

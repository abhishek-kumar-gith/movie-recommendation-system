import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ErrorMessage from '../components/ErrorMessage.jsx';
import PreferenceForm from '../components/PreferenceForm.jsx';
import PersonalizedMovieSection from '../components/PersonalizedMovieSection.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  clearBrowsingHistory,
  getActivity,
  getWatchlist,
  updatePreferences,
} from '../services/api.js';

export default function Profile() {
  const { user, refreshUser, logout, invalidatePersonalization } = useAuth();
  const navigate = useNavigate();
  const [activity, setActivity] = useState(null);
  const [watchlist, setWatchlist] = useState([]);
  const [error, setError] = useState('');
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getActivity(controller.signal),
      getWatchlist(controller.signal),
    ])
      .then(([activityData, watchlistData]) => {
        setActivity(activityData);
        setWatchlist(watchlistData);
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message);
      });
    return () => controller.abort();
  }, [user, clearing]);

  async function save(preferences) {
    await updatePreferences(preferences);
    await refreshUser();
    invalidatePersonalization();
  }

  async function clearHistory() {
    setClearing(true);
    setError('');
    try {
      await clearBrowsingHistory();
      invalidatePersonalization();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setClearing(false);
    }
  }

  async function signOut() {
    try {
      await logout();
      navigate('/', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <section className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8 sm:py-16">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff766b]">
        Your account
      </p>
      <div className="mt-3 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white sm:text-4xl">Profile</h1>
          <p className="mt-2 text-sm text-slate-400">
            {user?.name} · {user?.email}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/watchlist" className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">
            My watchlist
          </Link>
          <button type="button" onClick={signOut} className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">
            Log out
          </button>
        </div>
      </div>

      {error && <div className="mt-6"><ErrorMessage message={error} /></div>}
      <div className="mt-9 grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <div>
          <h2 className="mb-4 text-xl font-semibold text-white">Recommendation preferences</h2>
          <PreferenceForm
            initialPreferences={user?.preferences}
            onSave={save}
            submitLabel="Save preferences"
          />
        </div>
        <aside className="space-y-8">
          <div className="rounded-2xl border border-white/10 bg-[#111216] p-5">
            <h2 className="font-semibold text-white">Your activity</h2>
            <p className="mt-2 text-sm text-slate-400">
              {activity?.recentlyViewed.length ?? 0} recently viewed movies
            </p>
            <p className="mt-1 text-sm text-slate-400">
              {activity?.interactions.length ?? 0} likes or dislikes
            </p>
            <button
              type="button"
              onClick={clearHistory}
              disabled={clearing || !activity?.recentlyViewed.length}
              className="mt-4 text-sm font-medium text-[#ff9188] hover:text-white disabled:opacity-50"
            >
              {clearing ? 'Clearing…' : 'Clear browsing history'}
            </button>
          </div>
          <PersonalizedMovieSection
            title="Saved movies"
            items={watchlist.slice(0, 4)}
            empty="Your watchlist is empty."
          />
          <PersonalizedMovieSection
            title="Recently viewed"
            items={(activity?.recentlyViewed ?? []).slice(0, 4)}
            empty="Movie detail views you make while signed in will appear here."
          />
        </aside>
      </div>
    </section>
  );
}

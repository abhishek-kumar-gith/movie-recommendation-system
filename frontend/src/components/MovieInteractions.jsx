import { useEffect, useState } from 'react';
import { Bookmark, ThumbsDown, ThumbsUp } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import {
  addToWatchlist,
  getActivity,
  getWatchlist,
  removeFromWatchlist,
  setMovieInteraction,
} from '../services/api.js';

export default function MovieInteractions({ movieId, compact = false }) {
  const { user, invalidatePersonalization } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [reaction, setReaction] = useState(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!user) {
      setReaction(null);
      setSaved(false);
      return undefined;
    }
    const controller = new AbortController();
    Promise.all([
      getActivity(controller.signal),
      getWatchlist(controller.signal),
    ])
      .then(([activity, watchlist]) => {
        if (controller.signal.aborted) return;
        setReaction(
          activity.interactions.find((item) => item.movieId === movieId)?.action ?? null,
        );
        setSaved(watchlist.some((item) => item.movieId === movieId));
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message);
      });
    return () => controller.abort();
  }, [movieId, user]);

  async function updateReaction(nextReaction) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const action = reaction === nextReaction ? 'none' : nextReaction;
      await setMovieInteraction(movieId, action);
      setReaction(action === 'none' ? null : action);
      setNotice(action === 'none' ? 'Reaction removed.' : 'Your feedback was saved.');
      invalidatePersonalization();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleWatchlist() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (saved) {
        await removeFromWatchlist(movieId);
      } else {
        await addToWatchlist(movieId);
      }
      setSaved((current) => !current);
      setNotice(saved ? 'Removed from your watchlist.' : 'Saved to your watchlist.');
      invalidatePersonalization();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <p className={`${compact ? 'mt-4' : 'mt-7'} text-sm text-slate-300`}>
        <Link to="/login" className="font-semibold text-[#ff9188] hover:text-white">
          Sign in
        </Link>{' '}
        to like, rate, or save this movie.
      </p>
    );
  }

  return (
    <div className={`${compact ? 'mt-5' : 'mt-8'}`}>
      <div className="flex flex-wrap gap-2">
        <motion.button
          type="button"
          disabled={busy}
          aria-pressed={reaction === 'like'}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
          onClick={() => updateReaction('like')}
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${
            reaction === 'like'
              ? 'border-emerald-300/50 bg-emerald-300/15 text-emerald-100'
              : 'border-white/15 bg-black/20 text-white hover:bg-white/10'
          }`}
        >
          <ThumbsUp size={15} /> {reaction === 'like' ? 'Liked' : 'Like'}
        </motion.button>
        <motion.button
          type="button"
          disabled={busy}
          aria-pressed={reaction === 'dislike'}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
          onClick={() => updateReaction('dislike')}
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${
            reaction === 'dislike'
              ? 'border-rose-300/50 bg-rose-300/15 text-rose-100'
              : 'border-white/15 bg-black/20 text-white hover:bg-white/10'
          }`}
        >
          <ThumbsDown size={15} /> {reaction === 'dislike' ? 'Not for me' : 'Dislike'}
        </motion.button>
        <motion.button
          type="button"
          disabled={busy}
          aria-pressed={saved}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
          onClick={toggleWatchlist}
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${
            saved
              ? 'border-rose-300/50 bg-rose-300/15 text-rose-100'
              : 'border-white/15 bg-black/20 text-white hover:bg-white/10'
          }`}
        >
          <Bookmark size={15} className={saved ? 'fill-current' : ''} />
          {saved ? 'Saved' : 'Add to watchlist'}
        </motion.button>
      </div>
      {error && <p className="mt-3 text-sm text-rose-300" role="alert">{error}</p>}
      {notice && <p className="sr-only" role="status" aria-live="polite">{notice}</p>}
    </div>
  );
}

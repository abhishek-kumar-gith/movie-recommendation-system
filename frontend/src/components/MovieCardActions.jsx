import { useState } from 'react';
import { BookmarkPlus, ThumbsUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { addToWatchlist, setMovieInteraction } from '../services/api.js';

export default function MovieCardActions({ movie }) {
  const { user, invalidatePersonalization } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (!user) {
    return (
      <Link
        to="/login"
        onClick={(event) => event.stopPropagation()}
        className="card-action-button"
      >
        Sign in to save
      </Link>
    );
  }

  async function perform(action) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (action === 'like') {
        await setMovieInteraction(movie.movieId, 'like');
        setMessage('Added to your liked movies.');
      } else {
        await addToWatchlist(movie.movieId);
        setMessage('Saved to your watchlist.');
      }
      invalidatePersonalization();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card-actions" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        disabled={busy}
        onClick={() => perform('like')}
        aria-label={`Like ${movie.title}`}
        className="card-action-button"
      >
        <ThumbsUp size={14} /> Like
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => perform('watchlist')}
        aria-label={`Add ${movie.title} to watchlist`}
        className="card-action-button"
      >
        <BookmarkPlus size={14} /> Watchlist
      </button>
      {(message || error) && (
        <span className="sr-only" role={error ? 'alert' : 'status'} aria-live="polite">
          {error || message}
        </span>
      )}
    </div>
  );
}

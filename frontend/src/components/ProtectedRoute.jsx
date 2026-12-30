import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import LoadingSkeleton from './LoadingSkeleton.jsx';
import { getProtectedRedirect } from '../utils/authState.js';

export default function ProtectedRoute({ allowIncompleteOnboarding = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  const redirect = getProtectedRedirect({
    loading,
    user,
    allowIncompleteOnboarding,
  });
  if (redirect === 'loading') {
    return (
      <div className="mx-auto max-w-5xl px-5 py-16" role="status" aria-label="Loading account">
        <LoadingSkeleton count={2} />
      </div>
    );
  }
  if (redirect) {
    return (
      <Navigate
        to={redirect}
        replace
        state={redirect === '/login' ? { from: location } : undefined}
      />
    );
  }
  return <Outlet />;
}

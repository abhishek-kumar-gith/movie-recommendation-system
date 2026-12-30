import { Navigate, useNavigate } from 'react-router-dom';
import PreferenceForm from '../components/PreferenceForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { updatePreferences } from '../services/api.js';

export default function PreferenceOnboarding() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  if (user?.onboardingCompleted) {
    return <Navigate to="/" replace />;
  }

  async function save(preferences) {
    await updatePreferences(preferences);
    await refreshUser();
    navigate('/', { replace: true });
  }

  return (
    <section className="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff766b]">
        A few quick picks
      </p>
      <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">
        What do you love watching, {user?.name.split(' ')[0]}?
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
        Choose your genres, languages, and minimum rating. These choices are
        saved only to your account and shape your recommendations.
      </p>
      <div className="mt-8">
        <PreferenceForm
          initialPreferences={user?.preferences}
          onSave={save}
          submitLabel="Show my recommendations"
        />
      </div>
    </section>
  );
}

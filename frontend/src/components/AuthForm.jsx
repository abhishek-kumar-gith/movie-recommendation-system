import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../context/AuthContext.jsx';
import { getPostAuthPath } from '../utils/authState.js';

export default function AuthForm({ mode }) {
  const isRegister = mode === 'register';
  const { login, register, authError } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = isRegister ? await register(form) : await login(form);
      const destination = isRegister
        ? '/onboarding'
        : getPostAuthPath(user, location.state?.from?.pathname);
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <motion.form
      onSubmit={submit}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111216]/90 p-7 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-9"
    >
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff766b]">
        {isRegister ? 'Join the movie club' : 'Welcome back'}
      </p>
      <h1 className="mt-3 text-3xl font-bold text-white">
        {isRegister ? 'Create your account' : 'Sign in'}
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        {isRegister
          ? 'Save your preferences and get movie picks tailored to you.'
          : 'Sign in to see your recommendations and saved movies.'}
      </p>

      {isRegister && (
        <label className="mt-6 block text-sm font-medium text-slate-300">
          Name
          <input
            autoComplete="name"
            name="name"
            value={form.name}
            onChange={update}
            required
            maxLength={80}
            className="mt-2 w-full rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-white outline-none focus:border-[#f04438]/60"
          />
        </label>
      )}
      <label className="mt-5 block text-sm font-medium text-slate-300">
        Email
        <input
          autoComplete="email"
          name="email"
          type="email"
          value={form.email}
          onChange={update}
          required
          maxLength={254}
          className="mt-2 w-full rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-white outline-none focus:border-[#f04438]/60"
        />
      </label>
      <label className="mt-5 block text-sm font-medium text-slate-300">
        Password
        <input
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          name="password"
          type="password"
          value={form.password}
          onChange={update}
          required
          minLength={isRegister ? 8 : undefined}
          maxLength={128}
          className="mt-2 w-full rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-white outline-none focus:border-[#f04438]/60"
        />
        {isRegister && (
          <span className="mt-2 block text-xs text-slate-500">
            Use 8–128 characters with at least one letter and one number.
          </span>
        )}
      </label>

      {(error || authError) && (
        <p className="mt-5 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-sm text-rose-300" role="alert">
          {error || authError}
        </p>
      )}
      <button
        type="submit"
        disabled={submitting}
        className="mt-7 w-full rounded-full bg-[#f04438] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#ff594d] disabled:cursor-wait disabled:opacity-60"
      >
        {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
      </button>
      <p className="mt-6 text-center text-sm text-slate-500">
        {isRegister ? 'Already have an account?' : 'New to Movie Recommendation System?'}{' '}
        <Link
          to={isRegister ? '/login' : '/register'}
          className="font-semibold text-[#ff9188] hover:text-white"
        >
          {isRegister ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </motion.form>
  );
}

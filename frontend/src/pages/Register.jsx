import { Link } from 'react-router-dom';
import AuthForm from '../components/AuthForm.jsx';

export default function Register() {
  return (
    <section className="auth-page mx-auto flex min-h-[70vh] max-w-6xl flex-col items-center justify-center gap-8 px-5 py-14 sm:px-8">
      <AuthForm mode="register" />
      <Link to="/movies" className="text-sm text-slate-500 hover:text-white">
        Continue browsing as a guest
      </Link>
    </section>
  );
}

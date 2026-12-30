import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-5 text-center">
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#ff766b]">404 — SCENE MISSING</p>
      <h1 className="mt-4 text-4xl font-bold text-white">We couldn't find that page</h1>
      <p className="mt-3 text-slate-400">The page may have moved or the address may be incorrect.</p>
      <Link to="/" className="mt-7 rounded-full bg-[#f04438] px-6 py-3 text-sm font-bold text-white hover:bg-[#ff594d]">
        Back to home
      </Link>
    </section>
  );
}

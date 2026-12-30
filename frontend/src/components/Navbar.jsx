import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Clapperboard, ChevronDown, Menu, X } from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import AnimatedSearchBar from './AnimatedSearchBar.jsx';

function navLinkClass({ isActive }) {
  return `relative rounded-full px-3 py-2 text-sm font-medium transition ${
    isActive ? 'text-white' : 'text-slate-400 hover:text-white'
  }`;
}

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading, logout } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [search, setSearch] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    setSearch(new URLSearchParams(location.search).get('search') ?? '');
    setMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    function updateScrolled() {
      setScrolled(window.scrollY > 24);
    }

    updateScrolled();
    window.addEventListener('scroll', updateScrolled, { passive: true });
    return () => window.removeEventListener('scroll', updateScrolled);
  }, []);

  function submitSearch() {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    navigate(`/movies${params.size ? `?${params.toString()}` : ''}`);
    setMenuOpen(false);
  }

  async function signOut() {
    setLogoutError('');
    try {
      await logout();
      navigate('/', { replace: true });
    } catch (error) {
      setLogoutError(error.message);
    }
  }

  function renderSearch(compact = false) {
    return (
      <AnimatedSearchBar
        value={search}
        onChange={setSearch}
        onSubmit={submitSearch}
        placeholder={compact ? 'Search movie titles' : 'Search movies...'}
        compact={compact}
      />
    );
  }

  return (
    <motion.header
      animate={{
        backgroundColor: scrolled ? 'rgba(8, 9, 11, 0.96)' : 'rgba(8, 9, 11, 0.72)',
      }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.22 }}
      className="sticky top-0 z-50 border-b border-white/[0.08] backdrop-blur-2xl"
    >
      <div className="mx-auto flex h-[72px] max-w-[1480px] items-center gap-3 px-4 sm:px-7 xl:px-10">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5"
          aria-label="Movie Recommendation System home"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-rose-800 text-white shadow-lg shadow-rose-950/40">
            <Clapperboard aria-hidden="true" size={20} />
          </span>
          <span className="hidden text-[11px] font-black uppercase tracking-[0.16em] text-white sm:block">
            Movie <span className="text-rose-400">Discovery</span>
          </span>
        </Link>

        <nav className="ml-1 hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          <NavLink to="/" end className={navLinkClass}>
            {({ isActive }) => (
              <>
                Home
                {isActive && <motion.span layoutId="active-nav" className="absolute inset-0 -z-10 rounded-full bg-white/10" />}
              </>
            )}
          </NavLink>
          <NavLink to="/movies" className={navLinkClass}>
            {({ isActive }) => (
              <>
                Explore
                {isActive && <motion.span layoutId="active-nav" className="absolute inset-0 -z-10 rounded-full bg-white/10" />}
              </>
            )}
          </NavLink>
          <NavLink to="/recommendations" className={navLinkClass}>
            {({ isActive }) => (
              <>
                For you
                {isActive && <motion.span layoutId="active-nav" className="absolute inset-0 -z-10 rounded-full bg-white/10" />}
              </>
            )}
          </NavLink>
          <NavLink to="/about" className={navLinkClass}>
            {({ isActive }) => (
              <>
                About
                {isActive && <motion.span layoutId="active-nav" className="absolute inset-0 -z-10 rounded-full bg-white/10" />}
              </>
            )}
          </NavLink>
        </nav>

        <div className="ml-auto hidden w-full max-w-[290px] md:block">
          {renderSearch()}
        </div>

        <div className="ml-auto hidden items-center gap-2 md:flex lg:ml-0">
          {!loading &&
            (user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((open) => !open)}
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-medium text-white transition hover:bg-white/10"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-500/20 text-xs font-bold text-rose-200">
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                  {user.name.split(' ')[0]}
                  <ChevronDown size={14} className={`transition ${profileOpen ? 'rotate-180' : ''}`} />
                </button>
                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      role="menu"
                      initial={shouldReduceMotion ? false : { opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      className="absolute right-0 top-[calc(100%+10px)] w-48 rounded-2xl border border-white/10 bg-[#15171c]/95 p-2 shadow-2xl backdrop-blur-xl"
                    >
                      <Link role="menuitem" to="/profile" className="block rounded-xl px-3 py-2.5 text-sm text-slate-200 hover:bg-white/[0.07]">Profile & preferences</Link>
                      <Link role="menuitem" to="/watchlist" className="block rounded-xl px-3 py-2.5 text-sm text-slate-200 hover:bg-white/[0.07]">My watchlist</Link>
                      <button role="menuitem" type="button" onClick={signOut} className="w-full rounded-xl px-3 py-2.5 text-left text-sm text-rose-200 hover:bg-rose-400/10">Log out</button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <>
                <Link to="/login" className="rounded-full px-3 py-2 text-sm text-slate-300 transition hover:text-white">Sign in</Link>
                <Link to="/register" className="rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-500">Join</Link>
              </>
            ))}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="ml-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-200 transition hover:bg-white/10 md:hidden"
        >
          {menuOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {menuOpen && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-white/[0.07] px-4 py-4 md:hidden"
          >
            <div className="mb-4">{renderSearch(true)}</div>
            <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
              <NavLink to="/" end className={navLinkClass}>Home</NavLink>
              <NavLink to="/movies" className={navLinkClass}>Explore movies</NavLink>
              <NavLink to="/recommendations" className={navLinkClass}>Recommendations</NavLink>
              <NavLink to="/about" className={navLinkClass}>About</NavLink>
              {!loading &&
                (user ? (
                  <>
                    <NavLink to="/watchlist" className={navLinkClass}>My watchlist</NavLink>
                    <NavLink to="/profile" className={navLinkClass}>My profile</NavLink>
                    <button type="button" onClick={signOut} className="rounded-full px-3 py-2 text-left text-sm text-rose-200 hover:bg-white/5">Log out</button>
                  </>
                ) : (
                  <>
                    <NavLink to="/login" className={navLinkClass}>Sign in</NavLink>
                    <NavLink to="/register" className={navLinkClass}>Create account</NavLink>
                  </>
                ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
      {logoutError && (
        <p className="border-t border-white/[0.07] px-5 py-2 text-center text-xs text-rose-300" role="alert">
          {logoutError}
        </p>
      )}
    </motion.header>
  );
}

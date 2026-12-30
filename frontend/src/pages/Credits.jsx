import { motion, useReducedMotion } from 'framer-motion';

const tmdbLogoUrl =
  'https://www.themoviedb.org/assets/v4/logos/v2/blue_long_2-9665a76b1ae401a510ec1e0ca40ddcb3b0cfe45f1d51b77a308fea0845885648.svg';

export default function Credits() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="relative isolate overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto h-[28rem] max-w-4xl bg-[radial-gradient(ellipse_at_top,rgba(190,24,93,0.12),transparent_68%)]"
      />
      <motion.section
        aria-labelledby="credits-title"
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.3 }}
        className="mx-auto flex min-h-[55vh] max-w-3xl flex-col justify-center px-5 py-12 sm:px-8 sm:py-16"
      >
        <div className="rounded-3xl border border-white/[0.08] bg-[#0d0e12]/90 p-6 shadow-2xl shadow-black/25 backdrop-blur sm:p-10">
          <p className="eyebrow">Project attribution</p>
          <h1 id="credits-title" className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Credits
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
            This product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noreferrer"
            className="mt-7 inline-flex rounded-md focus-visible:outline"
            aria-label="Visit The Movie Database (TMDB)"
          >
            <img
              src={tmdbLogoUrl}
              alt="The Movie Database (TMDB)"
              width="154"
              height="22"
              loading="lazy"
            />
          </a>
        </div>
      </motion.section>
    </div>
  );
}

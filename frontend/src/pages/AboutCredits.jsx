import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';

export default function AboutCredits() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="relative isolate overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto h-[34rem] max-w-5xl bg-[radial-gradient(ellipse_at_top,rgba(190,24,93,0.16),transparent_68%)]"
      />
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.35 }}
        className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14"
      >
        <section
          aria-labelledby="about-title"
          className="rounded-3xl border border-white/[0.08] bg-[#0d0e12]/90 p-6 shadow-2xl shadow-black/25 backdrop-blur sm:p-10"
        >
          <div className="grid gap-8 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-10">
            <div
              role="img"
              aria-label="Abhishek Kumar initials avatar"
              className="flex h-24 w-24 items-center justify-center rounded-3xl border border-rose-300/20 bg-gradient-to-br from-rose-500/25 via-rose-900/20 to-white/[0.04] text-3xl font-bold tracking-wide text-rose-200 shadow-lg shadow-rose-950/30 sm:h-28 sm:w-28"
            >
              AK
            </div>
            <div>
              <p className="eyebrow">Developer profile</p>
              <h1 id="about-title" className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-5xl">
                Abhishek <span className="text-rose-400">Kumar</span>
              </h1>
              <p className="mt-2 text-base font-semibold text-slate-200 sm:text-lg">Software Developer</p>
              <p className="mt-3 text-sm leading-6 text-slate-400">
                B.Tech – Computer Science &amp; Engineering
              </p>
              <p className="mt-1 text-sm leading-6 text-slate-500">DCRUST, Murthal</p>
            </div>
          </div>

          <div className="mt-9 grid gap-8 border-t border-white/[0.08] pt-8 md:grid-cols-[1.15fr_0.85fr]">
            <section aria-labelledby="about-me-title">
              <h2 id="about-me-title" className="text-lg font-semibold text-white">About me</h2>
              <p className="mt-3 text-sm leading-7 text-slate-300">
                I am a Computer Science and Engineering student passionate about software development,
                MERN Stack, Cloud Computing, and DevOps.
              </p>
            </section>

            <section aria-labelledby="skills-title">
              <h2 id="skills-title" className="text-lg font-semibold text-white">Technical skills</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {[
                  'JavaScript',
                  'React',
                  'Tailwind CSS',
                  'Node.js',
                  'Express.js',
                  'MongoDB',
                  'Mongoose',
                  'REST APIs',
                  'Git',
                ].map((skill) => (
                  <li
                    key={skill}
                    className="rounded-full border border-white/[0.09] bg-white/[0.035] px-3 py-1.5 text-xs font-medium text-slate-300"
                  >
                    {skill}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="mt-8 grid gap-6 border-t border-white/[0.08] pt-8 md:grid-cols-2">
            <section aria-labelledby="project-title">
              <h2 id="project-title" className="text-lg font-semibold text-white">About this project</h2>
              <p className="mt-3 text-sm leading-7 text-slate-300">
                A movie discovery platform for exploring a curated catalog, searching titles, filtering
                by movie details, and finding personalized recommendations.
              </p>
            </section>
            <section aria-labelledby="stack-title">
              <h2 id="stack-title" className="text-lg font-semibold text-white">Technology stack</h2>
              <p className="mt-3 text-sm leading-7 text-slate-300">
                React, Vite, JavaScript, Tailwind CSS, React Router, Axios, Node.js, Express, MongoDB,
                and Mongoose.
              </p>
            </section>
          </div>

          <div className="mt-6 flex justify-end">
            <Link
              to="/credits"
              className="rounded-full px-2 py-1 text-xs text-slate-500 transition hover:text-rose-300 focus-visible:text-rose-300"
            >
              Credits
            </Link>
          </div>
        </section>
      </motion.div>
    </div>
  );
}

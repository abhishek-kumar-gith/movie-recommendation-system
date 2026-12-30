import MovieCarousel from './MovieCarousel.jsx';

export default function PersonalizedMovieSection({
  title,
  eyebrow,
  items,
  empty,
}) {
  if (!items?.length) {
    return empty ? <p className="text-sm text-slate-500">{empty}</p> : null;
  }

  return (
    <section>
      <div className="mb-5">
        {eyebrow && (
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ff766b]">
            {eyebrow}
          </p>
        )}
        <h2 className="mt-2 text-xl font-semibold text-white sm:text-2xl">{title}</h2>
      </div>
      <MovieCarousel items={items} />
    </section>
  );
}

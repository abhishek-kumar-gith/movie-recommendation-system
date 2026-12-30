import { useEffect, useState } from 'react';
import { A11y, Keyboard } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import MoviePoster from './MoviePoster.jsx';

export default function MovieThumbnailStrip({ movies, activeIndex, onSelect }) {
  const [swiper, setSwiper] = useState(null);

  useEffect(() => {
    if (swiper && !swiper.destroyed) swiper.slideTo(activeIndex);
  }, [activeIndex, swiper]);

  if (!movies?.length) {
    return null;
  }

  return (
    <div className="mx-auto w-full max-w-[1400px] px-5 pb-8 sm:px-8 xl:px-12">
      <Swiper
        modules={[A11y, Keyboard]}
        onSwiper={setSwiper}
        keyboard={{ enabled: true }}
        slidesPerView={2.2}
        spaceBetween={12}
        watchOverflow
        grabCursor
        breakpoints={{
          520: { slidesPerView: 3.2, spaceBetween: 14 },
          760: { slidesPerView: 4.2, spaceBetween: 16 },
          1120: { slidesPerView: 5.5, spaceBetween: 18 },
        }}
        aria-label="Featured movie selection"
      >
        {movies.map((movie, index) => (
          <SwiperSlide key={movie.movieId}>
            <button
              type="button"
              onClick={() => onSelect(index)}
              aria-current={index === activeIndex ? 'true' : undefined}
              aria-label={`Feature ${movie.title}`}
              className={`group relative block w-full overflow-hidden rounded-xl border text-left transition duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 ${
                index === activeIndex
                  ? 'scale-[1.03] border-rose-400/80 shadow-xl shadow-rose-950/30'
                  : 'border-white/10 opacity-70 hover:scale-[1.02] hover:opacity-100'
              }`}
            >
              <div className="aspect-[2/3] overflow-hidden bg-[#191b21]">
                <MoviePoster
                  title={movie.title}
                  posterUrl={movie.posterUrl}
                  genres={movie.genres}
                  releaseYear={movie.releaseYear}
                  imageSize="w342"
                  className="transition duration-500 group-hover:scale-105"
                />
              </div>
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 to-transparent px-3 pb-2 pt-8 text-xs font-semibold text-white">
                <span className="block truncate">{movie.title}</span>
              </span>
            </button>
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
}

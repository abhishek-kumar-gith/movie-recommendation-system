import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { A11y, Keyboard } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import MovieCard from './MovieCard.jsx';
import 'swiper/css';

export default function MovieCarousel({ items }) {
  const [swiper, setSwiper] = useState(null);
  const [canGoPrevious, setCanGoPrevious] = useState(false);
  const [canGoNext, setCanGoNext] = useState(false);

  if (!items?.length) {
    return null;
  }

  function updateControls(instance) {
    setCanGoPrevious(!instance.isBeginning);
    setCanGoNext(!instance.isEnd);
  }

  return (
    <div className="movie-carousel">
      <div className="mb-4 flex justify-end gap-2" hidden={items.length < 2}>
        <button
          type="button"
          onClick={() => swiper?.slidePrev()}
          disabled={!swiper || !canGoPrevious}
          aria-label="Previous movies"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-white/25 hover:bg-white/10 disabled:opacity-35"
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          onClick={() => swiper?.slideNext()}
          disabled={!swiper || !canGoNext}
          aria-label="Next movies"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-white/25 hover:bg-white/10 disabled:opacity-35"
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <Swiper
        modules={[A11y, Keyboard]}
        onSwiper={(instance) => {
          setSwiper(instance);
          updateControls(instance);
        }}
        onSlideChange={updateControls}
        onResize={updateControls}
        keyboard={{ enabled: true }}
        grabCursor
        watchOverflow
        spaceBetween={12}
        slidesPerView={2}
        breakpoints={{
          520: { slidesPerView: 3, spaceBetween: 16 },
          760: { slidesPerView: 4, spaceBetween: 18 },
          1120: { slidesPerView: 5, spaceBetween: 20 },
          1500: { slidesPerView: 6, spaceBetween: 22 },
        }}
        aria-label="Movie carousel"
      >
        {items.map((item) => {
          const movie = item.movie ?? item;
          return (
            <SwiperSlide key={movie.movieId} className="h-auto">
              <MovieCard movie={movie} recommendation={item} />
            </SwiperSlide>
          );
        })}
      </Swiper>
    </div>
  );
}

import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages < 2) {
    return null;
  }

  const firstPage = Math.max(1, pagination.page - 2);
  const lastPage = Math.min(pagination.totalPages, firstPage + 4);
  const pages = Array.from(
    { length: lastPage - firstPage + 1 },
    (_, index) => firstPage + index,
  );

  return (
    <nav aria-label="Movie result pages" className="mt-10 flex items-center justify-center gap-2">
      <button
        type="button"
        onClick={() => onPageChange(pagination.page - 1)}
        disabled={!pagination.hasPreviousPage}
        aria-label="Previous page"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-slate-300 enabled:hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
      >
        <ChevronLeft size={18} />
      </button>
      {pages.map((page) => (
        <button
          key={page}
          type="button"
          onClick={() => onPageChange(page)}
          aria-current={pagination.page === page ? 'page' : undefined}
          className={`h-10 min-w-10 rounded-full px-3 text-sm font-medium ${
            pagination.page === page
              ? 'bg-[#f04438] text-white'
              : 'border border-white/10 text-slate-300 hover:bg-white/10'
          }`}
        >
          {page}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onPageChange(pagination.page + 1)}
        disabled={!pagination.hasNextPage}
        aria-label="Next page"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-slate-300 enabled:hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
      >
        <ChevronRight size={18} />
      </button>
    </nav>
  );
}

export default function LoadingSkeleton({ count = 6 }) {
  return (
    <div
      aria-label="Loading movies"
      role="status"
      className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
    >
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="animate-pulse">
          <div className="aspect-[3/4] rounded-2xl bg-white/[0.06]" />
          <div className="mt-4 h-4 w-3/4 rounded bg-white/[0.06]" />
          <div className="mt-3 h-3 w-1/2 rounded bg-white/[0.04]" />
        </div>
      ))}
    </div>
  );
}

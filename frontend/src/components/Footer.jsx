export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="relative isolate overflow-hidden border-t border-white/[0.07] bg-[#08090b]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto h-40 max-w-3xl bg-[radial-gradient(ellipse_at_top,rgba(190,24,93,0.14),transparent_70%)]"
      />
      <div className="mx-auto flex max-w-[1400px] flex-col items-center px-5 py-7 text-center sm:px-8 sm:py-8 xl:px-12">
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-400 sm:text-[11px]">
          Designed &amp; Developed By
        </p>
        <p className="mt-2 text-lg font-bold tracking-wide text-rose-400 sm:text-xl">
          Abhishek Kumar
        </p>
        <p className="mt-1 text-xs text-slate-400 sm:text-sm">
          B.Tech – Computer Science &amp; Engineering
        </p>
        <p className="mt-1 text-xs text-slate-500 sm:text-sm">DCRUST, Murthal</p>
        <p className="mt-5 text-[11px] text-slate-500 sm:text-xs">
          © {currentYear} Abhishek Kumar
        </p>
      </div>
    </footer>
  );
}

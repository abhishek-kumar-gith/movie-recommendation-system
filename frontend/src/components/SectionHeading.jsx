import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function SectionHeading({ eyebrow, title, to, action = 'View all' }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#ff766b]">
            {eyebrow}
          </p>
        )}
        <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h2>
      </div>
      {to && (
        <Link
          to={to}
          className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-slate-400 transition hover:text-white"
        >
          {action}
          <ArrowRight size={16} />
        </Link>
      )}
    </div>
  );
}

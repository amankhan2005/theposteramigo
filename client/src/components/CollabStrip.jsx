import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export default function CollabStrip() {
  return (
    <section className="on-dark border-b border-white/15 bg-ink text-white" aria-label="Creator collab">
      <div className="wrap flex flex-col items-start justify-between gap-5 py-10 sm:flex-row sm:items-center lg:py-12">
        <h2 className="display text-[1.75rem] leading-tight lg:text-4xl">Are you a creator? Collab with us</h2>
        <Link to="/collab" className="btn-primary group shrink-0">Apply now <ArrowRight size={16} className="nudge" aria-hidden="true" /></Link>
      </div>
    </section>
  );
}

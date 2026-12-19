import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Reveal } from './Motion';

export const TAGLINE = 'Good walls. Good vibes.';

/** The small black label, a little crooked, above the main heading of a page. */
export const TiltLabel = ({ children = TAGLINE, className = '' }) => <span className={`tilt ${className}`}>{children}</span>;

/** The small grey word above a section heading. */
export const Eyebrow = ({ children, className = '' }) => <span className={`eyebrow ${className}`}>{children}</span>;

/**
 * A section heading: the grey eyebrow, the big title, a line of text, and a "View all" link on the right.
 * center puts it all in the middle (the link goes under it).
 */
export function SectionHead({ eyebrow, title, text, to, linkText = 'View all', side, center = false, tilt = false, className = 'mb-7 lg:mb-10', as: Tag = 'h2' }) {
  return (
    <Reveal className={`flex gap-6 ${center ? 'flex-col items-center text-center' : 'items-end justify-between'} ${className}`}>
      <div className="min-w-0">
        {tilt && <TiltLabel className="mb-4" />}
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <Tag className="section-title">{title}</Tag>
        {text && <p className={`mt-3 text-ink-soft ${center ? 'mx-auto max-w-xl' : 'max-w-xl'}`}>{text}</p>}
      </div>
      {side}
      {to && <Link to={to} className="group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[.95rem] font-bold underline decoration-2 underline-offset-4 hover:decoration-brand">{linkText} <ArrowRight size={16} className="nudge" aria-hidden="true" /></Link>}
    </Reveal>
  );
}

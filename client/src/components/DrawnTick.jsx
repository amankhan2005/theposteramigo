import { m, useReducedMotion } from 'framer-motion';
import { EASE } from '../utils/motion';

/** A circle that pops in and a tick that draws itself. */
export default function DrawnTick() {
  const still = useReducedMotion();
  return (
    <m.svg viewBox="0 0 80 80" className="mx-auto h-24 w-24" aria-hidden="true" initial={still ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.4, ease: EASE }}>
      <circle cx="40" cy="40" r="38" className="fill-brand" />
      <m.path d="M24 41.5 35.5 53 57 29" fill="none" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" className="stroke-ink" initial={still ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.3, ease: EASE }} />
    </m.svg>
  );
}

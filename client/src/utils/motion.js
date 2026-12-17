/**
 * One motion system for the whole site. Only transform and opacity ever move.
 * The same numbers are in index.css as --ease and --fast / --base / --slow.
 */
export const EASE = [0.2, 0.8, 0.2, 1];
export const EASE_CSS = 'cubic-bezier(.2,.8,.2,1)';
export const FAST = 0.2;
export const BASE = 0.3;
export const SLOW = 0.4;

const to = (duration, delay = 0) => ({ duration, delay, ease: EASE });

export const fadeUp = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: to(SLOW) } };
export const scaleIn = { hidden: { opacity: 0, scale: 0.9 }, show: { opacity: 1, scale: 1, transition: to(BASE) } };
export const slideIn = { hidden: { opacity: 0, x: 24 }, show: { opacity: 1, x: 0, transition: to(BASE) } };
/** Put on a parent: its children arrive one after another. */
export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };
export const presets = { fadeUp, scaleIn, slideIn, stagger };

export const page = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: to(FAST) };

export const stillMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

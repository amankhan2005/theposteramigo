import { LazyMotion, m, useReducedMotion } from 'framer-motion';
import { presets } from '../utils/motion';

// Loaded after the page has painted, so animation code never holds up the content
const features = () => import('../utils/motionFeatures').then((f) => f.default);

export const MotionRoot = ({ children }) => <LazyMotion features={features} strict>{children}</LazyMotion>;

/**
 * Arrives once, the first time it scrolls into view.
 * kind: fadeUp, scaleIn, slideIn, or stagger (its <Item> children arrive one after another).
 * order staggers neighbours by 60ms. off shows it at once.
 */
export function Reveal({ as = 'div', kind = 'fadeUp', order = 0, off = false, children, ...props }) {
  const still = useReducedMotion();
  const Plain = as;
  if (still || off) return <Plain {...props}>{children}</Plain>;
  const Tag = m[as];
  const { hidden, show } = presets[kind];
  return (
    <Tag
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '0px 0px -6% 0px' }}
      variants={{ hidden, show: { ...show, transition: { ...show.transition, delay: order * 0.06 } } }}
      {...props}
    >
      {children}
    </Tag>
  );
}

/** A child of <Reveal kind="stagger">. */
export function Item({ as = 'div', kind = 'fadeUp', children, ...props }) {
  const still = useReducedMotion();
  const Tag = still ? as : m[as];
  return <Tag {...(still ? {} : { variants: presets[kind] })} {...props}>{children}</Tag>;
}

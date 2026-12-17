import { m, useReducedMotion } from 'framer-motion';
import Poster from './Poster';

/**
 * Posters held like a hand of cards. Inside an <m.div whileHover="open" animate="rest"> they spread a little on hover.
 * images is a list of picture addresses.
 */
export default function Fan({ images, step = 34, turn = 7, width = '44%', sizes, eager = false }) {
  const still = useReducedMotion();
  const middle = (images.length - 1) / 2;
  return (
    <div className="relative mx-auto" style={{ width }}>
      {/* Gives the fan its height */}
      <div className="aspect-a4" />
      {images.map((src, i) => {
        const n = i - middle;
        const pose = (by) => ({ x: `${n * step * by}%`, y: `${n * n * 2.2 * by}%`, rotate: n * turn * by });
        return (
          <m.div key={src} className="absolute inset-0 origin-bottom" initial={pose(1)} variants={still ? undefined : { rest: pose(1), open: pose(1.28) }} transition={{ type: 'spring', stiffness: 160, damping: 20 }}>
            <Poster src={src} alt="" sizes={sizes} eager={eager} />
          </m.div>
        );
      })}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { imageUrl } from '../utils/image';

/**
 * Posters drifting sideways under the banner, with no heading. Two rows in opposite directions on computers, one on phones.
 * Each row holds its posters twice: when the first copy has moved out, the second is exactly where it started,
 * so the loop never jumps. Only transform moves (no layout work). Hover, touch or keyboard focus pauses it.
 * With reduced motion it is a plain row that you swipe.
 */
export default function AestheticStrip({ data }) {
  const still = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const resume = useRef();
  useEffect(() => () => clearTimeout(resume.current), []);
  if (data === null) return null; // no spotlight collection with posters
  const posters = data?.products || [];
  const half = Math.ceil(posters.length / 2);
  // A row needs enough posters to be wider than the screen, or the loop would show a gap
  const rows = posters.length >= 16 ? [posters.slice(0, half), posters.slice(half)] : [posters, posters];

  const touch = {
    onTouchStart: () => { clearTimeout(resume.current); setPaused(true); },
    onTouchEnd: () => { resume.current = setTimeout(() => setPaused(false), 1500); },
  };
  return (
    <section aria-label={data?.name ? `${data.name} posters` : 'Posters'} className={`strip ${paused ? 'strip-paused' : ''} ${still ? 'strip-still' : ''}`} {...touch}>
      {!data && <div className="strip-row"><div className="strip-track">{Array.from({ length: 12 }, (_, i) => <span key={i} className="strip-poster skeleton" />)}</div></div>}
      {data && rows.map((row, r) => (
        <div key={r} className={`strip-row ${r ? 'strip-row-2' : ''}`}>
          <ul className="strip-track" style={{ '--strip-time': `${Math.max(40, row.length * 6)}s` }}>
            {(still ? [row] : [row, row]).map((copy, c) => copy.map((p, i) => (
              <li key={`${c}-${p._id}`} aria-hidden={c ? 'true' : undefined}>
                <Link to={`/product/${p.slug}`} tabIndex={c ? -1 : undefined} className="strip-poster" aria-label={c ? undefined : p.title}>
                  <img src={imageUrl(p.images[0]?.url, 320)} alt="" loading={r === 0 && i < 8 && c === 0 ? 'eager' : 'lazy'} decoding="async" draggable="false" />
                </Link>
              </li>
            )))}
          </ul>
        </div>
      ))}
    </section>
  );
}

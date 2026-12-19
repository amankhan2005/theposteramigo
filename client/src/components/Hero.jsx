import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import avif1280 from '../assets/hero/hero-bg-1280.avif';
import avif1920 from '../assets/hero/hero-bg-1920.avif';
import webp1280 from '../assets/hero/hero-bg-1280.webp';
import webp1920 from '../assets/hero/hero-bg-1920.webp';
import phoneAvif480 from '../assets/hero/hero-phone-480.avif';
import phoneAvif800 from '../assets/hero/hero-phone-800.avif';
import phoneWebp480 from '../assets/hero/hero-phone-480.webp';
import phoneWebp800 from '../assets/hero/hero-phone-800.webp';
import { useStore } from '../context/StoreContext';
import { rupees } from '../utils/format';
import { priceFrom } from '../utils/sizes';

const HEADING = 'Posters that make your walls feel like home';
const KEY_WORD = 'walls'; // gets the yellow highlighter
const WIDE = '(min-width: 768px)';

/**
 * Home page banner. To change the picture, replace src/assets/hero/hero-bg.jpg and run "npm run images".
 * The --hero-* values in index.css describe the picture. The entrance is plain CSS, so it never waits for a script.
 */
export default function Hero() {
  const { settings } = useStore();
  const heading = useRef(null);

  // Find which line each word landed on, so the heading can arrive line by line
  useLayoutEffect(() => {
    let line = -1;
    let top = null;
    for (const word of heading.current.children) {
      if (word.offsetTop !== top) { line += 1; top = word.offsetTop; }
      word.style.setProperty('--line', line);
    }
  }, []);

  return (
    <section className="hero">
      <div className="hero-text">
        <h1 ref={heading} aria-label={HEADING}>
          {HEADING.split(' ').map((word, i) => <span key={i} aria-hidden="true" className="hero-word">{word === KEY_WORD ? <span className="mark">{word}</span> : word}&nbsp;</span>)}
        </h1>
        <div className="hero-late">
          <p className="hero-sub">Posters from {rupees(priceFrom(settings.prices, settings))}. Free delivery across India.</p>
          <div className="hero-buttons">
            <Link to="/shop" className="btn btn-primary">Shop posters</Link>
            <Link to="/custom" className="btn btn-light group">Print your own <ArrowRight size={16} className="nudge" aria-hidden="true" /></Link>
          </div>
        </div>
      </div>
      <picture>
        <source media={WIDE} type="image/avif" srcSet={`${avif1280} 1280w, ${avif1920} 1920w`} sizes="100vw" width="1672" height="941" />
        <source media={WIDE} type="image/webp" srcSet={`${webp1280} 1280w, ${webp1920} 1920w`} sizes="100vw" width="1672" height="941" />
        <source type="image/avif" srcSet={`${phoneAvif480} 480w, ${phoneAvif800} 800w`} sizes="100vw" />
        <img src={phoneWebp800} srcSet={`${phoneWebp480} 480w, ${phoneWebp800} 800w`} sizes="100vw" alt="A living room with a dark grey sofa and a wall of cricket posters" width="800" height="787" fetchpriority="high" className="hero-image" />
      </picture>
    </section>
  );
}

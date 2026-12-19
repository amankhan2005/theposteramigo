import { Link } from 'react-router-dom';
import { Award, ImagePlus, RefreshCcw, Truck } from 'lucide-react';
import avif768 from '../assets/hero/hero-main-768.avif';
import avif1280 from '../assets/hero/hero-main-1280.avif';
import avif1672 from '../assets/hero/hero-main-1672.avif';
import webp768 from '../assets/hero/hero-main-768.webp';
import webp1280 from '../assets/hero/hero-main-1280.webp';
import webp1672 from '../assets/hero/hero-main-1672.webp';
import { useStore } from '../context/StoreContext';
import { rupees } from '../utils/format';

/*
 * Home page banner. To change the picture, replace src/assets/hero/hero-main.jpg and run "npm run images".
 *
 * The picture (1672 x 941) has an empty light grey wall on its left (x 13% to 45%, top 60%), posters on the right
 * and a sofa below. On wide screens the words sit on that wall: black on it is 13:1, so the picture needs no
 * overlay. Narrower screens have no room there, so the words come first on white and the picture below them is
 * cut to the poster wall. index.css (.hero) has the measurements; index.html preloads the same files.
 */
const SIZES = '(min-width: 768px) 100vw, 180vw'; // phones show the right 56% of the picture
const AVIF = `${avif768} 768w, ${avif1280} 1280w, ${avif1672} 1672w`;
const WEBP = `${webp768} 768w, ${webp1280} 1280w, ${webp1672} 1672w`;

const TRUST = [
  [Truck, 'Free delivery across India'],
  [Award, 'Premium quality prints'],
  [ImagePlus, 'Custom sizes and photos'],
  [RefreshCcw, 'Replacement if damaged'],
];

export default function Hero() {
  const { settings } = useStore();
  const { prices, pocket } = settings;
  const line = [prices.a4 && `A4 posters from ${rupees(prices.a4)}`, pocket?.active && prices.pocket && `pocket posters from ${rupees(prices.pocket)}`].filter(Boolean).join(', ');

  return (
    <section aria-labelledby="hero-title">
      <div className="hero">
        <picture className="hero-picture">
          <source type="image/avif" srcSet={AVIF} sizes={SIZES} />
          <img
            src={webp1280}
            srcSet={WEBP}
            sizes={SIZES}
            width="1672"
            height="941"
            fetchpriority="high"
            decoding="async"
            alt="A light living room with a grey sofa, a desk with a games console, and a wall of framed music posters"
            className="hero-image"
          />
        </picture>
        <div className="hero-content">
          <div className="hero-text">
            <p className="hero-eyebrow">Good walls. Good vibes.</p>
            <h1 id="hero-title" className="hero-title">Posters for every wall</h1>
            <p className="hero-sub">{line ? `${line[0].toUpperCase()}${line.slice(1)}. ` : ''}Delivered across India.</p>
            <div className="hero-buttons">
              <Link to="/shop" className="btn-dark">Shop posters</Link>
              <Link to="/build-your-wall" className="btn-outline">Build your wall</Link>
            </div>
          </div>
        </div>
      </div>
      <ul className="hero-trust scroll-row" aria-label="Why shop with us">
        {TRUST.map(([Icon, text]) => (
          <li key={text}><Icon size={18} strokeWidth={1.75} aria-hidden="true" /> {text}</li>
        ))}
      </ul>
    </section>
  );
}

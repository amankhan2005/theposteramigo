import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { m, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import avif960 from '../assets/sections/build-your-wall-bg-960.avif';
import avif1920 from '../assets/sections/build-your-wall-bg-1920.avif';
import webp960 from '../assets/sections/build-your-wall-bg-960.webp';
import webp1920 from '../assets/sections/build-your-wall-bg-1920.webp';
import { Reveal } from './Motion';

// On phones the photo is cropped by its height, so ask for a width that fits
const SIZES = '(min-width: 1024px) 100vw, max(100vw, 125vh)';

/** Full-width photo section. To change the picture, replace src/assets/sections/build-your-wall-bg.jpg and run "npm run images". */
export default function BuildYourWall() {
  const section = useRef(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: section, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-5%', '5%']);
  const parallax = !still && window.matchMedia('(min-width: 1024px)').matches;
  return (
    <section ref={section} className="wall-section">
      <m.picture style={parallax ? { y } : undefined} className="absolute inset-0">
        <source type="image/avif" srcSet={`${avif960} 960w, ${avif1920} 1920w`} sizes={SIZES} />
        <img src={webp1920} srcSet={`${webp960} 960w, ${webp1920} 1920w`} sizes={SIZES} alt="A bedroom wall covered in posters above a wooden desk" width="1672" height="941" loading="lazy" decoding="async" className="wall-photo" />
      </m.picture>
      <div className="wrap relative z-10 pb-10 pt-24 lg:py-24">
        <Reveal className="mx-auto max-w-md lg:mx-0">
          <h2 className="display text-[clamp(2.75rem,6vw,5.25rem)]">Build your <span className="mark">wall</span></h2>
          <p className="mx-auto mt-4 max-w-xs text-[1.0625rem] lg:mx-0 lg:text-lg">Mix any posters you like. The more you pick, the more you get free.</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 lg:justify-start">
            <Link to="/shop" className="btn-primary">Shop posters</Link>
            <Link to="/custom-print" className="inline-flex min-h-[2.75rem] items-center gap-1.5 font-bold underline-offset-4 hover:underline">Print your own <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

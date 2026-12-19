import { useEffect, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { POCKET } from '../../config/mockup';
import { stillMotion } from '../../utils/motion';
import { imageUrl } from '../../utils/image';
import FadeImage from '../FadeImage';
import Poster from '../Poster';
import FramedPoster from '../room/FramedPoster';
import TrueSizePoster, { TRUE_SIZE_CAPTION } from '../room/TrueSizePoster';
import SizeComparison from './SizeComparison';

/**
 * The poster big in a frame in a living room (first, for single posters), then at its real size above a desk (with
 * the tape measure), flat, up close, as a pocket poster, next to the other sizes, then any extra photos. A split set
 * starts at its real size, three panels side by side. Swipe on phones, small pictures on computers.
 * Choosing a size switches to the real size, where only the poster grows or shrinks; the room stays put. onTry opens the photo picker.
 */
export default function Gallery({ product, size, onTry }) {
  const { title, images, options } = product;
  const main = images[0]?.url;
  const split = product.type === 'split';
  const sizes = options.map((o) => o.size);
  const track = useRef(null);
  const [at, setAt] = useState(0);
  const trueSizeAt = split ? 0 : 1;

  const show = (i, smooth = true) => track.current.scrollTo({ left: i * track.current.clientWidth, behavior: smooth && !stillMotion() ? 'smooth' : 'instant' });
  const chosen = useRef(size);
  useEffect(() => {
    if (chosen.current !== size) show(trueSizeAt);
    chosen.current = size;
  }, [size]); // eslint-disable-line react-hooks/exhaustive-deps

  const real = size === 'set' ? product.setSize || 'a4' : size; // a set shows one of its posters
  const slides = [
    ...(split ? [] : [['Style preview', (big) => (
      <FramedPoster src={main} look={big ? 'gallery' : 'card'} eager={big} alt={big ? `${title}, framed on a living room wall` : ''} sizes={big ? '(min-width: 1024px) 420px, 70vw' : '60px'} className="h-full w-full" />
    )]]),
    ['True size', (big) => (
      <TrueSizePoster src={main} size={real} tape={big} eager={big && split} small={!big} alt={big ? `${title}, at its real size on a wall above a desk` : ''} sizes={big ? '(min-width: 1024px) 480px, 70vw' : '40px'} className="h-full w-full" />
    ), true],
    ['Poster', (big) => (
      <div className="flex h-full w-full items-center justify-center bg-surface"><Poster src={main} size={real} alt={big ? `${title}, flat` : ''} sizes={big ? '(min-width: 1024px) 480px, 70vw' : '80px'} gap="2%" className={split ? '!w-[90%]' : '!w-[64%]'} /></div>
    )],
    ['Close-up', (big) => (
      <div className="relative h-full w-full overflow-hidden bg-surface"><FadeImage src={main} alt={big ? `${title}, close-up` : ''} sizes={big ? '(min-width: 1024px) 1000px, 150vw' : '160px'} className="origin-[50%_38%] scale-[1.8]" /></div>
    )],
    ...(sizes.includes(POCKET) ? [['Pocket', (big) => (
      <TrueSizePoster src={main} size={POCKET} tape={big} small={!big} alt={big ? `${title}, as a pocket poster, at its real size` : ''} sizes={big ? '300px' : '24px'} className="h-full w-full" />
    ), true]] : []),
    ...(sizes.filter((x) => x !== 'set').length > 1 ? [['Sizes', (big) => <SizeComparison src={main} sizes={sizes} value={size} label={big} />]] : []),
    ...images.slice(1).map((image, i) => [`Photo ${i + 2}`, (big) => (
      <img src={imageUrl(image.url, big ? 1200 : 200)} alt={big ? `${title}, photo ${i + 2}` : ''} loading="lazy" className={`h-full w-full ${big ? 'object-contain' : 'object-cover'}`} />
    )]),
  ];
  return (
    <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
      <ul
        ref={track}
        data-poster-image
        tabIndex={0}
        aria-label={`Pictures of ${title}`}
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-row overscroll-x-contain sm:mx-0 sm:rounded-lg sm:border sm:border-line"
      >
        {slides.map(([name, render], i) => <li key={name} aria-hidden={i !== at} className="aspect-square w-full shrink-0 snap-center lg:aspect-[1/1.02]">{render(true)}</li>)}
      </ul>
      {onTry && (
        <div className="pointer-events-none relative z-10 -mt-14 flex h-14 items-start justify-center">
          <button type="button" onClick={onTry} className="btn-pop pointer-events-auto inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-white px-4 py-2 text-sm font-bold transition-[transform,box-shadow]">
            <ImagePlus size={16} aria-hidden="true" /> Tap to try your photo
          </button>
        </div>
      )}
      {/* Under the picture, with its line always kept, so nothing moves when the picture changes */}
      <p className="mt-2 min-h-[1rem] text-center text-xs leading-4 text-ink-soft">{slides[at]?.[2] ? TRUE_SIZE_CAPTION : ''}</p>
      <div className="mt-1 flex justify-center lg:hidden" role="group" aria-label="Choose a picture">
        {slides.map(([name], i) => (
          <button key={name} type="button" onClick={() => show(i)} aria-label={name} aria-pressed={i === at} className="flex h-9 w-8 items-center justify-center">
            <span className={`h-2 w-2 rounded-full transition duration-200 ${i === at ? 'scale-125 bg-ink' : 'bg-ink/25'}`} />
          </button>
        ))}
      </div>
      <ul className="no-scrollbar mt-4 hidden gap-3 scroll-row p-1 lg:flex">
        {slides.map(([name, render], i) => (
          <li key={name} className="shrink-0">
            <button type="button" onClick={() => show(i)} aria-pressed={i === at} className="group block text-center">
              <span className={`block h-20 w-20 overflow-hidden rounded-lg border transition duration-200 ${i === at ? 'border-ink' : 'border-line group-hover:border-ink/40'}`}>{render(false)}</span>
              <span className={`mt-1.5 block text-xs ${i === at ? 'font-bold' : 'text-ink-soft'}`}>{name}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

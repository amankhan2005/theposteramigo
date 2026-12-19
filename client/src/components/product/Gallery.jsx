import { useEffect, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { isSplit, POCKET } from '../../config/mockup';
import { useMockups } from '../../hooks/useWalls';
import { stillMotion } from '../../utils/motion';
import { imageUrl } from '../../utils/image';
import FadeImage from '../FadeImage';
import Poster from '../Poster';
import MockupScene, { SpotPicture } from '../room/MockupScene';
import TrueSizePoster from '../room/TrueSizePoster';
import SizeComparison from './SizeComparison';

/** The poster in the frame of a room photo from Admin > Mockups (the first one marked "single"). */
function InARoom({ mockup, src, size, big, title }) {
  const slot = mockup.slots[0];
  return (
    <div className="flex h-full w-full items-center justify-center overflow-hidden bg-surface">
      <MockupScene mockup={mockup} eager={big} sizes={big ? '(min-width: 1024px) 720px, 100vw' : '80px'} alt={big ? `${title}, framed in a living room` : ''} className={mockup.image.width >= mockup.image.height ? 'w-full' : 'h-full'}>
        {(s, style) => s === slot && <div key={s.n} className="in-frame absolute overflow-hidden" style={style}><SpotPicture fill={{ src }} size={isSplit(size) ? size : 'a4'} sizes={big ? '360px' : '40px'} /></div>}
      </MockupScene>
    </div>
  );
}

/**
 * True size on a wall above a desk (with the tape measure), in a room, flat, up close, as a pocket poster, and next
 * to the other sizes, then any extra photos. Swipe on phones, small pictures on computers. onTry opens the photo picker.
 */
export default function Gallery({ product, size, onTry }) {
  const { title, images, options } = product;
  const main = images[0]?.url;
  const split = product.type === 'split';
  const sizes = options.map((o) => o.size);
  const track = useRef(null);
  const [at, setAt] = useState(0);

  const show = (i, smooth = true) => track.current.scrollTo({ left: i * track.current.clientWidth, behavior: smooth && !stillMotion() ? 'smooth' : 'instant' });
  // Choosing a size goes back to the wall, where the poster grows or shrinks
  const chosen = useRef(size);
  useEffect(() => {
    if (chosen.current !== size) show(0);
    chosen.current = size;
  }, [size]);

  const room = useMockups('single')?.[0];
  const real = size === 'set' ? product.setSize || 'a4' : size; // a set shows one of its posters
  const fit = sizes.filter((x) => x !== 'set' && x !== POCKET);
  const slides = [
    ['True size', (big) => (
      <TrueSizePoster src={main} size={real} fit={fit.length ? fit : [real]} tape={big} eager={big} alt={big ? `${title}, at its real size on a wall above a desk` : ''} sizes={big ? '(min-width: 1024px) 400px, 50vw' : '40px'} className="h-full w-full" />
    )],
    ...(room ? [['In a room', (big) => <InARoom mockup={room} src={main} size={real} big={big} title={title} />]] : []),
    ['Poster', (big) => (
      <div className="flex h-full w-full items-center justify-center bg-surface"><Poster src={main} size={real} alt={big ? `${title}, flat` : ''} sizes={big ? '(min-width: 1024px) 480px, 70vw' : '80px'} gap="2%" className={split ? '!w-[90%]' : '!w-[64%]'} /></div>
    )],
    ['Close-up', (big) => (
      <div className="relative h-full w-full overflow-hidden bg-surface"><FadeImage src={main} alt={big ? `${title}, close-up` : ''} sizes={big ? '(min-width: 1024px) 1000px, 150vw' : '160px'} className="origin-[50%_38%] scale-[1.8]" /></div>
    )],
    ...(sizes.includes(POCKET) ? [['Pocket', (big) => (
      <TrueSizePoster src={main} size={POCKET} fit={[POCKET, 'a4']} tape={big} alt={big ? `${title}, as a pocket poster, at its real size` : ''} sizes={big ? '200px' : '24px'} className="h-full w-full" />
    )]] : []),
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
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-row overscroll-x-contain sm:mx-0 sm:rounded-2xl sm:border-2 sm:border-ink"
      >
        {slides.map(([name, render], i) => <li key={name} aria-hidden={i !== at} className="aspect-square w-full shrink-0 snap-center lg:aspect-[1/1.02]">{render(true)}</li>)}
      </ul>
      {onTry && (
        <div className="pointer-events-none relative z-10 -mt-14 flex h-14 items-start justify-center">
          <button type="button" onClick={onTry} className="btn-pop pointer-events-auto inline-flex items-center gap-2 whitespace-nowrap rounded-full border-2 border-ink bg-white px-4 py-2 text-sm font-bold transition-[transform,box-shadow]">
            <ImagePlus size={16} aria-hidden="true" /> Tap to try your photo
          </button>
        </div>
      )}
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
              <span className={`block h-20 w-20 overflow-hidden rounded-xl border-2 transition duration-200 ${i === at ? 'border-ink shadow-hard-sm' : 'border-line group-hover:border-ink/40'}`}>{render(false)}</span>
              <span className={`mt-1.5 block text-xs ${i === at ? 'font-bold' : 'text-ink-soft'}`}>{name}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

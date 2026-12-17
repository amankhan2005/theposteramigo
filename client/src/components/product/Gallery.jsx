import { useEffect, useRef, useState } from 'react';
import { stillMotion } from '../../utils/motion';
import { imageUrl } from '../../utils/image';
import FadeImage from '../FadeImage';
import Poster from '../Poster';
import WallMockup from '../WallMockup';
import SizeComparison from './SizeComparison';

/** On the wall, flat, up close and next to the other sizes, then any extra photos. Swipe on phones, small pictures on computers. */
export default function Gallery({ product, size }) {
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

  const slides = [
    ['On the wall', (big) => (
      <WallMockup src={main} size={size} fit={sizes} view={big ? 'gallery' : 'card'} eager={big} label={big} alt={big ? `${title}, on a wall, at its real size` : ''} sizes={big ? '(min-width: 1024px) 720px, 100vw' : '80px'} className="h-full w-full" />
    )],
    ['Poster', (big) => (
      <div className="flex h-full w-full items-center justify-center bg-surface"><Poster src={main} size={size} alt={big ? `${title}, flat` : ''} sizes={big ? '(min-width: 1024px) 480px, 70vw' : '80px'} gap="2%" className={split ? '!w-[90%]' : '!w-[64%]'} /></div>
    )],
    ['Close-up', (big) => (
      <div className="relative h-full w-full overflow-hidden bg-surface"><FadeImage src={main} alt={big ? `${title}, close-up` : ''} sizes={big ? '(min-width: 1024px) 1000px, 150vw' : '160px'} className="origin-[50%_38%] scale-[1.8]" /></div>
    )],
    ...(sizes.length > 1 ? [['Sizes', (big) => <SizeComparison src={main} sizes={sizes} value={size} label={big} />]] : []),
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
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain sm:mx-0 sm:rounded-2xl"
      >
        {slides.map(([name, render], i) => <li key={name} aria-hidden={i !== at} className="aspect-square w-full shrink-0 snap-center lg:aspect-[1/1.02]">{render(true)}</li>)}
      </ul>
      <div className="mt-1 flex justify-center lg:hidden" role="group" aria-label="Choose a picture">
        {slides.map(([name], i) => (
          <button key={name} type="button" onClick={() => show(i)} aria-label={name} aria-pressed={i === at} className="flex h-9 w-8 items-center justify-center">
            <span className={`h-2 w-2 rounded-full transition duration-200 ${i === at ? 'scale-125 bg-ink' : 'bg-ink/25'}`} />
          </button>
        ))}
      </div>
      <ul className="no-scrollbar mt-4 hidden gap-3 overflow-x-auto p-1 lg:flex">
        {slides.map(([name, render], i) => (
          <li key={name} className="shrink-0">
            <button type="button" onClick={() => show(i)} aria-pressed={i === at} className="group block text-center">
              <span className={`block h-20 w-20 overflow-hidden rounded-xl border transition duration-200 ${i === at ? 'border-ink ring-1 ring-ink' : 'border-line group-hover:border-ink/40'}`}>{render(false)}</span>
              <span className={`mt-1.5 block text-xs ${i === at ? 'font-bold' : 'text-ink-soft'}`}>{name}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

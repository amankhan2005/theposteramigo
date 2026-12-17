import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Reveal } from './Motion';
import ProductCard from './ProductCard';

/** One sideways-scrolling row of posters for a black section, with a title and "View all". Arrows appear on computers. */
export default function PosterRow({ title, to, products }) {
  const row = useRef(null);
  const [ends, setEnds] = useState({ start: true, end: false });
  const check = () => {
    const { scrollLeft, clientWidth, scrollWidth } = row.current;
    setEnds({ start: scrollLeft < 8, end: scrollLeft + clientWidth > scrollWidth - 8 });
  };
  useEffect(check, [products.length]);
  const move = (way) => row.current.scrollBy({ left: way * row.current.clientWidth * 0.8, behavior: 'smooth' });
  const arrow = 'icon-btn border border-white/40 text-white hover:bg-white/10 disabled:opacity-35';
  return (
    <section aria-label={title}>
      <div className="mb-5 flex items-center justify-between gap-4">
        <h3 className="display text-[1.75rem] lg:text-4xl">{title}</h3>
        <div className="flex items-center gap-3">
          <Link to={to} className="link text-[.95rem]">View all<span className="sr-only"> {title}</span></Link>
          <span className="hidden gap-2 lg:flex">
            <button className={arrow} disabled={ends.start} onClick={() => move(-1)} aria-label={`Scroll ${title} back`}><ChevronLeft size={20} /></button>
            <button className={arrow} disabled={ends.end} onClick={() => move(1)} aria-label={`Scroll ${title} forward`}><ChevronRight size={20} /></button>
          </span>
        </div>
      </div>
      {/* The extra space inside keeps lifted cards and their shadows from being cut off */}
      <ul ref={row} onScroll={check} className="no-scrollbar -mx-4 -mb-4 -mt-3 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 pt-3 sm:-mx-6 sm:scroll-px-6 sm:gap-5 sm:px-6 lg:gap-6">
        {products.map((p, i) => (
          <Reveal as="li" order={Math.min(i, 6)} key={p._id} className="w-[46vw] max-w-[13.5rem] shrink-0 snap-start sm:w-[13.5rem] lg:w-[17rem] lg:max-w-none">
            <ProductCard panel product={p} sizes="(min-width: 1024px) 256px, (min-width: 640px) 200px, 46vw" />
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

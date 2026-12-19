import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { Reveal } from './Motion';
import ProductCard from './ProductCard';

/**
 * Posters in a row that scrolls sideways, with a title and a link. Arrows appear on computers.
 * The normal row is for black sections. light is for white ones: a large title, five posters across on computers,
 * and a little over two on phones, so people see that it scrolls. fresh shows the "New" badges.
 */
export default function PosterRow({ eyebrow, title, text, to, linkText = 'View all', products, light = false, fresh = false, startSize, compact = false }) {
  const row = useRef(null);
  const [ends, setEnds] = useState({ start: true, end: false });
  const check = () => {
    const { scrollLeft, clientWidth, scrollWidth } = row.current;
    setEnds({ start: scrollLeft < 8, end: scrollLeft + clientWidth > scrollWidth - 8 });
  };
  useEffect(check, [products?.length]);
  const move = (way) => row.current.scrollBy({ left: way * row.current.clientWidth * 0.8, behavior: 'smooth' });
  const arrow = `icon-btn border-2 disabled:opacity-35 ${light ? 'border-ink bg-white hover:bg-brand' : 'border-white/40 text-white hover:bg-white/10'}`;
  const Title = light ? 'h2' : 'h3';
  const card = compact
    ? 'w-[calc((100%-1.5rem)/2.3)] sm:w-[calc((100%-3.75rem)/4.3)] lg:w-[calc((100%-7.5rem)/6)]'
    : light
    ? 'w-[calc((100%-1.5rem)/2.3)] sm:w-[calc((100%-2.5rem)/3.3)] lg:w-[calc((100%-6rem)/5)]'
    : 'w-[46vw] max-w-[13.5rem] sm:w-[13.5rem] lg:w-[17rem] lg:max-w-none';
  return (
    <section aria-label={title}>
      <div className={`flex justify-between gap-4 ${light ? 'mb-6 items-end lg:mb-8' : 'mb-5 items-center'}`}>
        <div>
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <Title className={light ? 'section-title' : 'display text-[1.75rem] lg:text-4xl'}>{title}</Title>
          {text && <p className="mt-2 text-ink-soft">{text}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <Link to={to} className="group inline-flex items-center gap-1.5 whitespace-nowrap text-[.95rem] font-bold underline decoration-2 underline-offset-4 hover:decoration-brand">{linkText}{light && <ArrowRight size={16} className="nudge" aria-hidden="true" />}{linkText === 'View all' && <span className="sr-only"> {title}</span>}</Link>
          <span className="hidden gap-2 lg:flex">
            <button className={arrow} disabled={ends.start} onClick={() => move(-1)} aria-label={`Scroll ${title} back`}><ChevronLeft size={20} /></button>
            <button className={arrow} disabled={ends.end} onClick={() => move(1)} aria-label={`Scroll ${title} forward`}><ChevronRight size={20} /></button>
          </span>
        </div>
      </div>
      {/* The extra space inside keeps lifted cards and their shadows from being cut off */}
      <ul ref={row} onScroll={check} className={`no-scrollbar -mx-4 -mb-4 -mt-3 flex snap-x scroll-px-4 scroll-row px-4 pb-6 pt-3 sm:-mx-6 sm:scroll-px-6 sm:gap-5 sm:px-6 lg:gap-6 ${light ? 'gap-3' : 'gap-4'}`}>
        {!products && Array.from({ length: 5 }, (_, i) => <li key={i} className={`shrink-0 ${card}`}><div className="skeleton aspect-[4/5] !rounded-2xl" /><div className="skeleton mt-4 h-5 w-3/4" /><div className="skeleton mt-3 h-9" /><div className="skeleton mt-2.5 h-11 !rounded-full" /></li>)}
        {products?.map((p, i) => (
          <Reveal as="li" order={Math.min(i, 6)} key={p._id} className={`shrink-0 snap-start ${card}`}>
            <ProductCard panel={!light} fresh={fresh} product={p} startSize={startSize} sizes={light ? '(min-width: 1024px) 230px, (min-width: 640px) 30vw, 42vw' : '(min-width: 1024px) 256px, (min-width: 640px) 200px, 46vw'} />
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

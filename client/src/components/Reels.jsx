import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Pause, Play } from 'lucide-react';
import { useFetch } from '../hooks/useFetch';
import { imageUrl } from '../utils/image';
import { SectionHead } from './Heading';
import Modal from './Modal';

/** Phones that ask to save data, and people who turn motion off, get still posters: nothing plays or moves by itself. */
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || Boolean(navigator.connection?.saveData);

/** A muted clip that plays only while it is on the screen. */
function Clip({ reel, still, small = true, eager = false }) {
  const video = useRef(null);
  useEffect(() => {
    const el = video.current;
    if (!el || still) return undefined;
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) el.play().catch(() => {});
      else el.pause();
    }, { threshold: 0.35 });
    watch.observe(el);
    return () => watch.disconnect();
  }, [still]);
  const src = small ? reel.small : reel;
  return (
    <video ref={video} muted playsInline loop preload={eager ? 'metadata' : 'none'} poster={reel.poster || undefined} className="h-full w-full object-cover" aria-hidden="true" tabIndex={-1}>
      {src.webm && <source src={src.webm} type="video/webm" />}
      <source src={src.mp4} type="video/mp4" />
    </video>
  );
}

/** One reel, big, with who sent it and the posters on their wall. */
function Viewer({ reel, onClose }) {
  const video = useRef(null);
  const [playing, setPlaying] = useState(!calm());
  useEffect(() => {
    if (playing) video.current?.play().catch(() => setPlaying(false));
    else video.current?.pause();
  }, [playing]);
  return (
    <Modal title={`${reel.firstName}${reel.city ? `, ${reel.city}` : ''}`} onClose={onClose} place="center">
      <div className="mx-auto w-full max-w-[22rem]">
        <div className="relative aspect-[9/16] overflow-hidden rounded-2xl border-2 border-ink bg-ink">
          <video ref={video} muted playsInline loop autoPlay={playing} poster={reel.poster || undefined} className="h-full w-full object-cover" aria-label={`Video of ${reel.firstName}'s wall`}>
            {reel.webm && <source src={reel.webm} type="video/webm" />}
            <source src={reel.mp4} type="video/mp4" />
          </video>
          <button type="button" onClick={() => setPlaying((p) => !p)} className="icon-btn absolute bottom-3 right-3 border-2 border-ink bg-white" aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
        </div>
        {reel.city && <p className="mt-3 flex items-center gap-1.5 text-sm text-ink-soft"><MapPin size={16} aria-hidden="true" /> {reel.city}</p>}
        {reel.products.length > 0 && (
          <ul className="mt-3 space-y-2">
            {reel.products.map((p) => (
              <li key={p._id}>
                <Link to={`/product/${p.slug}`} onClick={onClose} className="box box-press flex items-center gap-3 p-2 pr-4">
                  {p.image && <img src={imageUrl(p.image, 120)} alt="" className="h-14 w-10 rounded object-cover" />}
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">{p.title}</span>
                  <span className="whitespace-nowrap text-sm font-bold">Shop this poster</span> <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}

/**
 * Real customers' walls: short muted clips scrolling right to left without end. Hover or touch stops the row,
 * a finger can swipe it, a tap opens the clip. Hidden until three reels are live (the server sends none before).
 */
export default function Reels() {
  const { data } = useFetch('/reels');
  const [open, setOpen] = useState(null);
  const [still] = useState(calm);
  const row = useRef(null);
  const reels = data?.reels || [];
  // Enough copies that one copy is always wider than the screen, so the jump back by one copy is never seen
  const copies = still ? 1 : Math.max(2, Math.ceil(24 / Math.max(1, reels.length)));

  // Moves by itself with scrollLeft, so a finger or a trackpad can still swipe it. The list is there several
  // times: past the first copy, jump back by one copy, which looks the same.
  useEffect(() => {
    const el = row.current;
    if (!el || still || reels.length < 3) return undefined;
    let held = false;
    let frame;
    let last = performance.now();
    let at = el.scrollLeft;
    const hold = () => { held = true; };
    const go = () => { held = false; at = el.scrollLeft; last = performance.now(); };
    const tick = (time) => {
      const dt = Math.min(64, time - last);
      last = time;
      if (!held && !document.hidden) {
        at += dt * 0.04;
        const one = el.scrollWidth / copies;
        if (at >= one) at -= one;
        el.scrollLeft = at;
      } else {
        at = el.scrollLeft;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const on = [['pointerenter', hold], ['pointerleave', go], ['touchstart', hold], ['touchend', () => setTimeout(go, 1500)], ['focusin', hold], ['focusout', go]];
    on.forEach(([name, fn]) => el.addEventListener(name, fn, { passive: true }));
    return () => {
      cancelAnimationFrame(frame);
      on.forEach(([name, fn]) => el.removeEventListener(name, fn));
    };
  }, [still, reels.length, copies]);

  if (reels.length < 3) return null;
  const shown = Array.from({ length: copies }, () => reels).flat();
  return (
    <section className="section overflow-hidden" aria-labelledby="reels-title">
      <div className="wrap">
        <SectionHead eyebrow="Real customers" title={<span id="reels-title">Fan walls</span>} text="Posters on real walls, sent in by the people who hung them." />
      </div>
      <ul ref={row} className="no-scrollbar flex gap-4 overflow-x-auto px-4 pb-6 pt-1 [contain:paint] sm:px-6 lg:gap-6">
        {shown.map((reel, i) => (
          <li key={`${reel._id}-${i}`} className="w-[42%] max-w-[15rem] shrink-0 sm:w-[13rem] lg:w-[15rem]" aria-hidden={i >= reels.length || undefined}>
            <button type="button" onClick={() => setOpen(reel)} tabIndex={i >= reels.length ? -1 : 0} className="box box-press block w-full overflow-hidden text-left">
              <span className="block aspect-[9/16] bg-ink"><Clip reel={reel} still={still} eager={i < 4} /></span>
              <span className="block border-t-2 border-ink px-3 py-2.5">
                <span className="block truncate text-sm font-bold">{reel.firstName}</span>
                <span className="block truncate text-xs text-ink-soft">{reel.city || ' '}</span>
              </span>
              <span className="sr-only">Watch {reel.firstName}'s wall</span>
            </button>
          </li>
        ))}
      </ul>
      {open && <Viewer reel={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

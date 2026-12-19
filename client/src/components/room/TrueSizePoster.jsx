import { useLayoutEffect, useRef, useState } from 'react';
import { printSize, SIZES } from '../../config/mockup';
import { BORDER_IN, inchLabel, SPLIT_GAP_IN } from '../../config/room';
import CropPicture from '../CropPicture';
import FadeImage from '../FadeImage';
import RoomWall from './RoomWall';

/**
 * The true-size view: the wall above the desk (the monitor is about 31 in wide, a 34-inch screen) stays put for
 * every size, and only the poster changes size, at one fixed scale per kind of product:
 *   a single poster: the biggest size, 13 x 19 in, fills 70 % of the height (so A6 is about 21 %, A4 about 43 %);
 *   a split set: the widest set, three A3 panels, fills 85 % of the width.
 * The poster hangs a fixed distance above the monitor, so a bigger size grows upwards and to both sides.
 */
const GAP_IN = 2; // from the top of the monitor to the bottom of the poster
const BIGGEST = { single: SIZES['13x19'].h / 0.7, split: (SIZES.a3.w * 3 + SPLIT_GAP_IN * 2) / 0.85 };

/** The window onto the room, in inches, for a box of this shape. It depends only on the kind and the shape. */
function fixedView(split, aspect) {
  const vh = split ? BIGGEST.split / aspect : BIGGEST.single;
  const vw = split ? BIGGEST.split : BIGGEST.single * aspect;
  const tallest = split ? SIZES.a3.h : SIZES['13x19'].h;
  const free = Math.max(0, vh - tallest - GAP_IN);
  return { x: -vw / 2, y: -GAP_IN - tallest - free * 0.2, w: vw, h: vh }; // most of the free space below, for the monitor
}

/** Goes under every true-size preview (Gallery.jsx, PosterStage.jsx), outside it, so nothing covers it. */
export const TRUE_SIZE_CAPTION = 'Shown at real size compared to a 34-inch monitor';

const SLIDE = 'transition-[left,top,width,height] duration-300 ease-out motion-reduce:transition-none';

/** A measuring line along one edge of the box, with its length in a black pill. It moves with the poster. */
function Tape({ box, axis }) {
  const across = axis === 'x';
  const style = across
    ? { left: box.left, width: box.width, top: `calc(${box.top} + ${box.height} + max(6px, 1.6cqw))` }
    : { top: box.top, height: box.height, left: `calc(${box.left} + ${box.width} + max(6px, 1.6cqw))` };
  const tick = across ? 'top-1/2 h-[max(8px,2.2cqw)] w-px -translate-y-1/2' : 'left-1/2 w-[max(8px,2.2cqw)] h-px -translate-x-1/2';
  return (
    <div className={`pointer-events-none absolute ${SLIDE} ${across ? 'h-px' : 'w-px'}`} style={style} aria-hidden="true">
      <span className="absolute inset-0 bg-ink" />
      <span className={`absolute bg-ink ${tick} ${across ? 'left-0' : 'top-0'}`} />
      <span className={`absolute bg-ink ${tick} ${across ? 'right-0' : 'bottom-0'}`} />
      <span className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-ink px-[0.6em] py-[0.15em] text-[max(10px,2.6cqw)] font-bold leading-snug text-white ${across ? '' : '-rotate-90'}`}>
        {inchLabel(across ? box.inW : box.inH)}
      </span>
    </div>
  );
}

/**
 * One poster (or a split set) at its real size on the true-size wall, with a thin white border and a soft shadow.
 * tape adds the measuring lines. crop is for customers' photos. The caption (TRUE_SIZE_CAPTION) goes under it.
 */
export default function TrueSizePoster({ src, alt, crop, size = 'a4', landscape = false, tape = true, aspect: start = 1, eager = false, small = false, sizes = '50vw', className = '' }) {
  const print = printSize({ size, landscape });
  const split = print.panels > 1;
  // The room takes the shape of its box, measured, so the photo and the poster always line up
  const room = useRef(null);
  const [aspect, setAspect] = useState(start);
  useLayoutEffect(() => {
    const el = room.current;
    if (!el) return undefined;
    const measure = () => el.clientHeight && setAspect(Math.round((el.clientWidth / el.clientHeight) * 1000) / 1000);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const view = fixedView(split, aspect);
  const inches = { left: -print.totalW / 2, top: -GAP_IN - print.h, w: print.totalW, h: print.h };
  const percent = (n, of) => `${(n / of) * 100}%`;
  const box = {
    left: percent(inches.left - view.x, view.w),
    top: percent(inches.top - view.y, view.h),
    width: percent(inches.w, view.w),
    height: percent(inches.h, view.h),
    inW: inches.w,
    inH: inches.h,
  };
  return (
    <div className={`relative bg-white ${className}`}>
      <div ref={room} className="absolute inset-0">
        <RoomWall view={view} aspect={aspect} small={small} eager={eager} className="absolute inset-0" label={alt}>
          {() => (
            <>
              <div className={`print-box absolute flex ${SLIDE}`} style={{ left: box.left, top: box.top, width: box.width, height: box.height, gap: percent(SPLIT_GAP_IN, print.totalW) }}>
                {Array.from({ length: print.panels }, (_, i) => (
                  <div key={i} className="wall-print relative min-w-0 flex-1 bg-white" style={{ padding: `${(BORDER_IN / print.w) * 100}%` }}>
                    <div className="relative h-full w-full overflow-hidden">
                      {crop ? <CropPicture src={src} crop={crop} alt={i === 0 ? alt : ''} panel={i} panels={print.panels} /> : (
                        <div className="absolute inset-y-0" style={{ width: `${print.panels * 100}%`, left: `${-100 * i}%` }}>
                          <FadeImage src={src} alt={i === 0 ? alt : ''} eager={eager} sizes={sizes} />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {tape && <><Tape box={box} axis="x" /><Tape box={box} axis="y" /></>}
            </>
          )}
        </RoomWall>
      </div>
    </div>
  );
}

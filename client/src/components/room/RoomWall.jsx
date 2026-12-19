import { useMemo } from 'react';
import { inchLabel, ROOM } from '../../config/room';

const P = ROOM.photo.box; // the photo, in inches

/** How far above the monitor one poster hangs when zoomed in: close, so the monitor stays in view as the size guide. */
const zoomGap = (h) => Math.min(3.5, Math.max(1.2, h * 0.15));

/**
 * Where what hangs sits: its box in inches, centred above the monitor with its bottom edge at the hanging line.
 * zoom: one poster seen up close (true-size view), which hangs closer to the monitor.
 */
export const hangBox = ({ w, h }, { zoom = false } = {}) => ({ left: -w / 2, top: -(zoom ? zoomGap(h) : ROOM.aboveMonitorIn) - h, w, h });

/**
 * Where to look in the room, in inches: { x, y, w, h }, in the shape of the box (aspect = width / height).
 *   zoom: the poster fills about 60 % of the height (or 82 % of the width, for a wide split set), with the top of the
 *         monitor in view below it as the size guide.
 *   otherwise: a whole wall of posters with room around it, the monitor and some of the desk.
 */
export function roomView({ w, h }, aspect, { zoom = false, tight = false } = {}) {
  if (zoom) {
    let vh = h / 0.6;
    let vw = vh * aspect;
    if (w > vw * 0.82) {
      vw = w / 0.82;
      vh = vw / aspect;
    }
    const middle = -zoomGap(h) - h / 2;
    const y = Math.max(middle - vh * 0.42, -vh * 0.86); // keep the top of the monitor in view
    return { x: -vw / 2, y, w: vw, h: vh };
  }
  const bottomOfArt = -ROOM.aboveMonitorIn;
  // tight: a small card, close to the posters, with just the top of the monitor below them
  const mx = tight ? Math.max(2, w * 0.06) : Math.max(5, w * 0.12);
  let left = Math.min(-w / 2, tight ? 0 : -ROOM.monitor.w / 2 - 2) - mx;
  let right = -left;
  let top = bottomOfArt - h - (tight ? Math.max(2, h * 0.08) : Math.max(4, h * 0.14));
  let bottom = tight ? 6 : ROOM.deskTop + 3;
  let vw = right - left;
  let vh = bottom - top;
  if (vw / vh < aspect) {
    const add = vh * aspect - vw;
    left -= add / 2;
    right += add / 2;
    vw = right - left;
  } else {
    const add = vw / aspect - vh;
    const down = tight ? add * 0.4 : Math.max(0, Math.min(add * 0.6, P.top + P.h - bottom)); // show more of the desk first, then more wall
    bottom += down;
    top -= add - down;
    vh = bottom - top;
  }
  return { x: left, y: top, w: vw, h: vh };
}

/**
 * A tape measure: the width under the box and the height on its right, in inches. They grow into place when the
 * size changes (key them by size). scale is the width of the view, so the lines and numbers keep their size.
 */
export function Tape({ box, scale, className = '' }) {
  const s = scale / 100; // 1 % of the view
  const gap = 1.6 * s;
  const tick = 1.1 * s;
  const stroke = 0.32 * s;
  const font = 2.9 * s;
  const y = box.top + box.h + gap + tick;
  const x = box.left + box.w + gap + tick;
  const pill = (cx, cy, text, vertical) => {
    const pw = text.length * font * 0.6 + font * 0.9;
    const ph = font * 1.5;
    return (
      <g transform={vertical ? `rotate(-90 ${cx} ${cy})` : undefined}>
        <rect x={cx - pw / 2} y={cy - ph / 2} width={pw} height={ph} rx={ph / 2} fill="#111" />
        <text x={cx} y={cy + font * 0.36} textAnchor="middle" fontSize={font} fontWeight="700" fill="#fff" fontFamily="Rubik, system-ui, sans-serif">{text}</text>
      </g>
    );
  };
  return (
    <g className={`tape ${className}`} stroke="#111" strokeWidth={stroke} strokeLinecap="round" aria-hidden="true">
      <g className="tape-x">
        <line x1={box.left} x2={box.left + box.w} y1={y} y2={y} />
        <line x1={box.left} x2={box.left} y1={y - tick} y2={y + tick} />
        <line x1={box.left + box.w} x2={box.left + box.w} y1={y - tick} y2={y + tick} />
        <g stroke="none">{pill(box.left + box.w / 2, y, inchLabel(box.w))}</g>
      </g>
      <g className="tape-y">
        <line x1={x} x2={x} y1={box.top} y2={box.top + box.h} />
        <line x1={x - tick} x2={x + tick} y1={box.top} y2={box.top} />
        <line x1={x - tick} x2={x + tick} y1={box.top + box.h} y2={box.top + box.h} />
        <g stroke="none">{pill(x, box.top + box.h / 2, inchLabel(box.h), true)}</g>
      </g>
    </g>
  );
}

/** The room photo, in the two widths made by "npm run images". */
export function RoomPhoto({ small = false, eager = false, className = '' }) {
  const img = small ? ROOM.photo.small : ROOM.photo.large;
  return (
    <picture>
      <source type="image/avif" srcSet={img.avif} />
      <img src={img.webp} alt="" width={ROOM.photo.width} height={ROOM.photo.height} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} className={`select-none ${className}`} />
    </picture>
  );
}

/**
 * The true-size wall: the desk photo (config/room.js), seen through a window `view` in inches. children is a function
 * that gets place(box) and returns what to hang; place turns a box in inches into a position in percent of the photo,
 * so posters move with it. over is drawn in inches on top, for example a <Tape>.
 * When the view changes (another size), the camera glides there: only a transform changes.
 */
export default function RoomWall({ fit, aspect = 1, zoom = false, tight = false, small = false, eager = false, className = '', children, over, label = 'A wall above a desk with a monitor' }) {
  const view = useMemo(() => roomView(fit, aspect, { zoom, tight }), [fit.w, fit.h, aspect, zoom, tight]); // eslint-disable-line react-hooks/exhaustive-deps
  // Zoomed in, what hangs is placed on the photo (in % of it) and glides with it. A whole wall is placed in the
  // frame instead (in % of the view), so its numbers and labels keep their size.
  const within = zoom ? P : { left: view.x, top: view.y, w: view.w, h: view.h };
  const place = (box) => ({
    left: `${((box.left - within.left) / within.w) * 100}%`,
    top: `${((box.top - within.top) / within.h) * 100}%`,
    width: `${(box.w / within.w) * 100}%`,
    height: `${(box.h / within.h) * 100}%`,
  });
  const k = P.w / view.w;
  const camera = `scale(${k}) translate(${(-(view.x - P.left) / P.w) * 100}%, ${(-(view.y - P.top) / P.h) * 100}%)`;
  const drawn = (
    <>
      {children?.(place, view)}
      {over && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox={`${within.left} ${within.top} ${within.w} ${within.h}`} preserveAspectRatio="none">
          {over(view)}
        </svg>
      )}
    </>
  );
  return (
    <div className={`room relative overflow-hidden ${className}`} style={{ aspectRatio: aspect, background: ROOM.photo.wall }} role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true}>
      <div className={`absolute left-0 top-0 w-full origin-top-left ${zoom ? 'transition-transform duration-300 ease-out motion-reduce:transition-none' : ''}`} style={{ aspectRatio: `${P.w} / ${P.h}`, transform: camera }}>
        <RoomPhoto small={small} eager={eager} className="absolute inset-0 h-full w-full" />
        {zoom && drawn}
      </div>
      {!zoom && drawn}
    </div>
  );
}

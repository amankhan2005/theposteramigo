import { useMemo } from 'react';
import { inchLabel, ROOM } from '../../config/room';
import RoomArt, { DESK } from './RoomArt';

/**
 * Where to look in the room: the frame (in inches) that shows `content` hanging above the monitor with room
 * around it, stretched to the shape of the box (aspect = width / height).
 * content is the size of what hangs: { w, h }. Its bottom edge is ROOM.aboveMonitorIn above the monitor.
 */
export function roomView({ w, h }, aspect) {
  const bottomOfArt = -ROOM.aboveMonitorIn;
  const mx = Math.max(5, w * 0.12);
  let left = Math.min(-w / 2, -ROOM.monitor.w / 2 - 2) - mx;
  let right = -left;
  let top = bottomOfArt - h - Math.max(4, h * 0.14);
  let bottom = DESK.top + 3;
  let vw = right - left;
  let vh = bottom - top;
  if (vw / vh < aspect) {
    const add = vh * aspect - vw;
    left -= add / 2;
    right += add / 2;
    vw = right - left;
  } else {
    const add = vw / aspect - vh;
    const down = Math.min(add * 0.6, DESK.floor + 8 - bottom); // show more of the desk first, then more wall
    bottom += down;
    top -= add - down;
    vh = bottom - top;
  }
  return { x: left, y: top, w: vw, h: vh };
}

/** Where what hangs sits: its box in inches, centred above the monitor with its bottom edge at the hanging line. */
export const hangBox = ({ w, h }) => ({ left: -w / 2, top: -ROOM.aboveMonitorIn - h, w, h });

/**
 * A tape measure: the width under the box and the height on its right, in inches. They grow into place when the
 * size changes (key them by size). scale is the width of the view, so the lines and numbers keep their size.
 */
export function Tape({ box, scale, className = '' }) {
  const s = scale / 100; // 1 % of the view
  const gap = 1.6 * s;
  const tick = 1.1 * s;
  const stroke = 0.28 * s;
  const font = 2.5 * s;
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

/**
 * The true-size wall: the drawn desk room, framed around what hangs on it. children is a function that gets
 * place(box) and returns what to draw on top; place turns a box in inches into a CSS position in percent.
 * over is drawn in the room's own units (inches), for example a <Tape>.
 */
export default function RoomWall({ fit, aspect = 1, className = '', children, over, label = 'A wall above a desk with a wide monitor' }) {
  const view = useMemo(() => roomView(fit, aspect), [fit.w, fit.h, aspect]); // eslint-disable-line react-hooks/exhaustive-deps
  const place = (box) => ({
    left: `${((box.left - view.x) / view.w) * 100}%`,
    top: `${((box.top - view.y) / view.h) * 100}%`,
    width: `${(box.w / view.w) * 100}%`,
    height: `${(box.h / view.h) * 100}%`,
  });
  return (
    <div className={`room relative overflow-hidden bg-[#EDE3D0] ${className}`} style={{ aspectRatio: aspect }} role="img" aria-label={label}>
      <svg className="absolute inset-0 h-full w-full" viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} preserveAspectRatio="xMidYMid slice"><RoomArt /></svg>
      {children?.(place, view)}
      {over && <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} preserveAspectRatio="xMidYMid slice">{over(view)}</svg>}
    </div>
  );
}

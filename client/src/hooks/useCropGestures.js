import { useRef, useState } from 'react';

/**
 * Drag to move, pinch or pull a corner to zoom, arrow keys and + / - on a keyboard.
 * Put `props` on the picture. `corner` starts a drag on one of its corners. active is true while a finger or the mouse is down.
 */
export function useCropGestures({ view, crop, move, off = false }) {
  const picture = useRef(null);
  const fingers = useRef(new Map());
  const start = useRef(null);
  const [active, setActive] = useState(false);

  const gap = () => { const [a, b] = [...fingers.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const begin = (corner) => (e) => {
    if (off || (e.pointerType === 'mouse' && e.button)) return;
    e.stopPropagation();
    picture.current.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const box = picture.current.getBoundingClientRect();
    const middle = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    start.current = { corner, box, middle, view, x: e.clientX, y: e.clientY, reach: Math.hypot(e.clientX - middle.x, e.clientY - middle.y), gap: fingers.current.size > 1 ? gap() : 0 };
    setActive(true);
  };
  const onPointerMove = (e) => {
    const s = start.current;
    if (!s || !fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (s.gap && fingers.current.size > 1) move({ zoom: (s.view.zoom * gap()) / s.gap });
    else if (s.corner) move({ zoom: s.view.zoom * (s.reach / Math.max(20, Math.hypot(e.clientX - s.middle.x, e.clientY - s.middle.y))) });
    else if (!s.gap) move({ cx: s.view.cx - ((e.clientX - s.x) / s.box.width) * crop.w, cy: s.view.cy - ((e.clientY - s.y) / s.box.height) * crop.h });
  };
  const end = (e) => {
    fingers.current.delete(e.pointerId);
    if (!fingers.current.size) { start.current = null; setActive(false); }
  };
  const onKeyDown = (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step) { e.preventDefault(); move({ cx: view.cx + step[0] * crop.w * 0.04, cy: view.cy + step[1] * crop.h * 0.04 }); }
    if (e.key === '+' || e.key === '=') move({ zoom: view.zoom * 1.15 });
    if (e.key === '-') move({ zoom: view.zoom / 1.15 });
  };
  return {
    active,
    corner: begin(true),
    props: { ref: picture, role: 'group', tabIndex: 0, onPointerDown: begin(false), onPointerMove, onPointerUp: end, onPointerCancel: end, onKeyDown },
  };
}

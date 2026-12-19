import { useSyncExternalStore } from 'react';

/**
 * Drag and drop for the wall builder, with mouse, trackpad and fingers. A mouse drag starts after a small move;
 * a finger has to rest on the poster for a moment first (a long press), so swiping still scrolls the page.
 * Spots that take a drop carry data-drop-spot="<number>". One drag at a time.
 *   payload: { kind: "poster", product } from the tray, or { kind: "spot", n } for a filled spot (to swap)
 */
let drag = { payload: null, preview: null, x: 0, y: 0, over: null };
const listeners = new Set();
const emit = (changes) => {
  drag = { ...drag, ...changes };
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useDragState = () => useSyncExternalStore(subscribe, () => drag);

let onDrop = null;
/** The builder says what a drop does: (payload, spotNumber) => void. */
export const setDropHandler = (fn) => { onDrop = fn; };

const MOUSE_START = 5; // pixels
const TOUCH_SLOP = 8;
const LONG_PRESS = 320; // ms

// While a finger drags, the page must not scroll. Listening here, not passive, is the only way to stop it.
if (typeof document !== 'undefined') {
  document.addEventListener('touchmove', (e) => { if (drag.payload) e.preventDefault(); }, { passive: false });
}

const spotAt = (x, y) => {
  const el = document.elementFromPoint(x, y)?.closest('[data-drop-spot]');
  return el ? Number(el.dataset.dropSpot) : null;
};

/** Props for something that can be dragged: <button {...dragSource(payload, picture)}>. */
export function dragSource(payload, preview) {
  return {
    onPointerDown(e) {
      if (e.button !== 0 || drag.payload) return;
      const touch = e.pointerType === 'touch';
      const start = { x: e.clientX, y: e.clientY };
      let started = false;
      let timer = null;
      const begin = (x, y) => {
        started = true;
        clearTimeout(timer);
        navigator.vibrate?.(8);
        document.documentElement.classList.add('dragging');
        emit({ payload, preview, x, y, over: spotAt(x, y) });
      };
      const move = (ev) => {
        const far = Math.hypot(ev.clientX - start.x, ev.clientY - start.y);
        if (!started) {
          if (touch) {
            if (far > TOUCH_SLOP) stop(); // a swipe: let the page scroll
          } else if (far > MOUSE_START) begin(ev.clientX, ev.clientY);
          return;
        }
        emit({ x: ev.clientX, y: ev.clientY, over: spotAt(ev.clientX, ev.clientY) });
      };
      const up = (ev) => {
        if (started) {
          const target = spotAt(ev.clientX, ev.clientY);
          // A drag is not also a tap
          const swallow = (c) => { c.stopPropagation(); c.preventDefault(); };
          window.addEventListener('click', swallow, { capture: true, once: true });
          setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 60);
          if (target !== null) onDrop?.(payload, target);
        }
        stop();
      };
      const stop = () => {
        clearTimeout(timer);
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', stop);
        document.documentElement.classList.remove('dragging');
        if (drag.payload) emit({ payload: null, preview: null, over: null });
      };
      if (touch) timer = setTimeout(() => begin(start.x, start.y), LONG_PRESS);
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
      document.addEventListener('pointercancel', stop);
    },
    onContextMenu: (e) => e.preventDefault(), // a long press on a phone would open the image menu
    style: { WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' },
  };
}

/** The poster that follows the pointer while it is dragged. Put it once on the page. */
export function DragLayer() {
  const { payload, preview, x, y, over } = useDragState();
  if (!payload) return null;
  return (
    <div className="pointer-events-none fixed left-0 top-0 z-[70]" style={{ transform: `translate(${x - 36}px, ${y - 50}px)` }} aria-hidden="true">
      <div className={`w-[72px] rotate-[-4deg] overflow-hidden rounded-md border-2 border-ink bg-white shadow-hard transition-transform duration-150 ${over !== null ? 'scale-90' : 'scale-105'}`}>
        {preview ? <img src={preview} alt="" className="aspect-a4 w-full object-cover" draggable={false} /> : <div className="aspect-a4 bg-surface" />}
      </div>
    </div>
  );
}

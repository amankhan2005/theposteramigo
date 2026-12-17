import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EASE_CSS, stillMotion } from '../utils/motion';

/**
 * Put cards in another order by dragging a handle, with a finger, a mouse or the arrow keys.
 * Put `list` on the list and data-photo={id} on every card. The other cards slide to their new places.
 */
export function useReorder(ids, reorder) {
  const list = useRef(null);
  const [dragged, setDragged] = useState(null);
  const at = useRef(null); // where the finger is
  const rest = useRef(0); // no new move until the cards have arrived
  const move = useRef(reorder);
  move.current = reorder;

  // Slide: remember where every card was, then move it from there
  const places = useRef(new Map());
  const order = useRef('');
  useLayoutEffect(() => {
    const key = ids.join();
    const now = new Map();
    for (const el of list.current?.querySelectorAll('[data-photo]') || []) {
      const id = el.dataset.photo;
      const place = [el.offsetLeft, el.offsetTop];
      now.set(id, place);
      const was = places.current.get(id);
      const [x, y] = was ? [was[0] - place[0], was[1] - place[1]] : [0, 0];
      if ((x || y) && key !== order.current && !stillMotion()) el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 200, easing: EASE_CSS });
    }
    places.current = now;
    order.current = key;
  });

  // While dragging: swap with the card under the finger, and scroll near the edges of the screen
  useEffect(() => {
    if (!dragged) return undefined;
    let frame;
    const look = () => {
      const { x, y } = at.current;
      if (y < 130) window.scrollBy(0, -9);
      else if (y > window.innerHeight - 170) window.scrollBy(0, 9);
      if (performance.now() > rest.current) {
        const over = document.elementFromPoint(x, y)?.closest('[data-photo]')?.dataset.photo;
        if (over && over !== dragged) {
          move.current(dragged, over);
          rest.current = performance.now() + 260;
        }
      }
      frame = requestAnimationFrame(look);
    };
    frame = requestAnimationFrame(look);
    // On the window, because the card itself moves in the page and would lose the pointer
    const follow = (e) => { at.current = { x: e.clientX, y: e.clientY }; };
    const drop = () => setDragged(null);
    const events = [['pointermove', follow], ['pointerup', drop], ['pointercancel', drop]];
    events.forEach(([name, run]) => window.addEventListener(name, run));
    return () => {
      cancelAnimationFrame(frame);
      events.forEach(([name, run]) => window.removeEventListener(name, run));
    };
  }, [dragged]);

  const handle = (id) => ({
    onPointerDown: (e) => {
      if (e.pointerType === 'mouse' && e.button) return;
      at.current = { x: e.clientX, y: e.clientY };
      setDragged(id);
    },
    onKeyDown: (e) => {
      const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      const next = step && ids[ids.indexOf(id) + step];
      if (step) e.preventDefault();
      if (next) {
        const button = e.currentTarget;
        reorder(id, next);
        requestAnimationFrame(() => button.focus()); // the card moved, keep the focus on it
      }
    },
  });
  return { list, dragged, handle };
}

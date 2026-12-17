import { useState } from 'react';

/**
 * Drag rows of an admin list into another order with the mouse. Give the arrows the same `move`.
 * setList changes the order on screen, onDone(list) saves it when the row is dropped.
 */
export function useDragOrder(list, setList, onDone, idOf = (x) => x._id) {
  const [dragged, setDragged] = useState(null);
  const move = (from, to) => {
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    setList(next);
    return next;
  };
  const row = (item, i) => ({
    draggable: true,
    onDragStart: (e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(idOf(item))); setDragged(idOf(item)); },
    onDragOver: (e) => {
      e.preventDefault();
      const from = list.findIndex((x) => idOf(x) === dragged);
      if (from >= 0 && from !== i) move(from, i);
    },
    onDrop: (e) => e.preventDefault(),
    onDragEnd: () => { setDragged(null); onDone(list); },
  });
  return { dragged, move, row };
}

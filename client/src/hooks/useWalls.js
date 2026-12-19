import { useEffect, useState } from 'react';
import api from '../api/client';

/** The walls that can be built, fetched once and kept for the visit: { layouts, mockups, discount }. */
let cached = null;
let waiting = null;
export function loadWalls() {
  if (cached) return Promise.resolve(cached);
  waiting ||= api.get('/walls').then((data) => { cached = data; return data; }).finally(() => { waiting = null; });
  return waiting;
}

export function useWalls() {
  const [state, setState] = useState({ data: cached, error: null });
  useEffect(() => {
    if (cached) return undefined;
    let live = true;
    loadWalls().then((data) => live && setState({ data, error: null }), (error) => live && setState({ data: null, error }));
    return () => { live = false; };
  }, []);
  return state;
}

/** The room mockups of one kind ("single", "collection" or "pocket"). */
export function useMockups(kind) {
  const { data } = useWalls();
  return data?.mockups.filter((m) => m.kind === kind) || null;
}

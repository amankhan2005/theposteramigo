import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { getPage } from '../api/client';

/**
 * Pages 1 to `page` of a product list, joined into one. Asking for one more page only fetches
 * that page; opening a link to page 3 fetches all three, so the Back button lands where you were.
 */
export function useProductPages(query, page) {
  const [state, setState] = useState({ query: null, chunks: [], total: 0, pages: 0, loading: true, error: null });
  const [attempt, setAttempt] = useState(0);
  const loaded = useRef(state);
  loaded.current = state;

  useEffect(() => {
    const controller = new AbortController();
    const same = loaded.current.query === query;
    const have = same ? loaded.current.chunks : [];
    const missing = Array.from({ length: Math.max(0, page - have.length) }, (_, i) => have.length + i + 1);
    if (!missing.length) {
      setState((s) => ({ ...s, chunks: s.chunks.slice(0, page), loading: false }));
      return undefined;
    }
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.all(missing.map((n) => getPage(`/products?${query}&page=${n}`, { signal: controller.signal })))
      .then((results) => {
        const { total, pages } = results.at(-1);
        setState({ query, chunks: [...have, ...results.map((r) => r.products)], total, pages, loading: false, error: null });
      })
      .catch((error) => {
        if (!axios.isCancel(error)) setState((s) => ({ ...s, loading: false, error }));
      });
    return () => controller.abort();
  }, [query, page, attempt]);

  const fresh = state.query === query;
  return {
    products: state.query === null ? null : state.chunks.flat(),
    stale: !fresh,
    total: state.total,
    hasMore: fresh && state.chunks.length < state.pages,
    loading: state.loading,
    error: state.error,
    reload: useCallback(() => setAttempt((n) => n + 1), []),
  };
}

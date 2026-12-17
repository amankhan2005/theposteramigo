export default function Pagination({ page, pages, onPage }) {
  const go = (p) => {
    onPage(p);
    window.scrollTo({ top: 0 });
  };
  return (
    <nav className="mt-12 flex items-center justify-center gap-3" aria-label="Pages">
      <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => go(page - 1)}>Previous</button>
      <span className="text-sm tabular-nums">Page {page} of {pages}</span>
      <button className="btn-outline btn-sm" disabled={page >= pages} onClick={() => go(page + 1)}>Next</button>
    </nav>
  );
}

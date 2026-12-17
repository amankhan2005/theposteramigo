import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

/** Home > Aesthetic > It Girls. items is [[name, path], ...], and the last one is the page itself. */
export default function Breadcrumb({ items }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-ink-soft">
        {[['Home', '/'], ...items].map(([name, to], i, all) => (
          <li key={to + name} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight size={16} aria-hidden="true" />}
            {i < all.length - 1 ? <Link to={to} className="hover:text-ink hover:underline">{name}</Link> : <span aria-current="page" className="text-ink">{name}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export const breadcrumbData = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [['Home', '/'], ...items].map(([name, to], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${window.location.origin}${to}` })),
});

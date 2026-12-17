import { useLocation } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import ChipRow from './ChipRow';

/** Phones and tablets: a row of collections under the header on the home and shop pages. */
export default function CategoryChips() {
  const { pathname, search } = useLocation();
  const { collections } = useStore();
  if (pathname !== '/' && pathname !== '/shop') return null;
  return (
    <div className="min-h-[4rem] border-t border-line px-4 sm:px-6 lg:hidden">
      <ChipRow label="Collections" items={[{ to: '/shop', name: 'All', on: pathname === '/shop' && !search }, ...collections.map((c) => ({ to: `/collections/${c.slug}`, name: c.name }))]} />
    </div>
  );
}

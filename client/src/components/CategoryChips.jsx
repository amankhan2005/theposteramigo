import { useLocation } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import ChipRow from './ChipRow';

/** Phones and tablets: a row of collections under the header on the home page. The other pages have their own chips. */
export default function CategoryChips() {
  const { pathname } = useLocation();
  const { collections } = useStore();
  if (pathname !== '/') return null;
  return (
    <div className="min-h-[4rem] border-t border-line px-4 sm:px-6 lg:hidden">
      <ChipRow label="Collections" items={[{ to: '/shop', name: 'All' }, ...collections.map((c) => ({ to: `/collections/${c.slug}`, name: c.name }))]} />
    </div>
  );
}

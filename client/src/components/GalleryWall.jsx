import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useFetch } from '../hooks/useFetch';
import { rupees } from '../utils/format';
import { useStore } from '../context/StoreContext';
import { innerCategories } from '../utils/shop';
import FadeImage from './FadeImage';
import { Reveal } from './Motion';

/** Which posters hang double size, so that three and six columns both end in a straight line. */
const LARGE = { 12: [0, 7], 9: [1], 6: [0, 3] };

/** The spotlight collection on the home page: category buttons that change the wall below them at once. */
export default function GalleryWall({ spotlight }) {
  const { collections } = useStore();
  const [chosen, setChosen] = useState('');
  const collection = collections.find((c) => c.slug === spotlight.slug);
  const { data, loading } = useFetch(chosen ? `/products?sort=featured&limit=12&category=${chosen}` : null);
  // Keep the old wall up until the new one is here
  const [shown, setShown] = useState(spotlight.products);
  useEffect(() => {
    if (!chosen) setShown(spotlight.products);
    else if (data && !loading) setShown(data.products);
  }, [chosen, data, loading, spotlight.products]);

  const products = shown.length >= 6 ? shown.slice(0, shown.length - (shown.length % 3)) : shown;
  const large = LARGE[products.length] || [];
  const inner = collection ? innerCategories(collection) : [];
  const chip = (slug, name) => <button key={slug} type="button" aria-pressed={chosen === slug} onClick={() => setChosen(slug)} className={`chip ${chosen === slug ? 'chip-on' : ''}`}>{name}</button>;
  return (
    <section className="bg-surface" aria-label={spotlight.name}>
      <div className="wrap section">
        <Reveal className="text-center">
          <h2 className="display text-[clamp(2.75rem,8vw,5.5rem)] leading-none">{spotlight.name}</h2>
          <p className="mt-3 text-ink-soft lg:text-lg">{spotlight.description}</p>
        </Reveal>
        {inner.length > 0 && (
          <div className="no-scrollbar -mx-4 mt-6 overflow-x-auto px-4 sm:-mx-6 sm:px-6" role="group" aria-label={`Categories in ${spotlight.name}`}>
            <div className="mx-auto flex w-max gap-2">{chip('', 'All')}{inner.map((c) => chip(c.slug, c.name))}</div>
          </div>
        )}
        <ul key={products.map((p) => p._id).join()} className={`mt-8 grid animate-rise gap-2.5 transition-opacity duration-200 sm:gap-4 lg:mt-10 lg:gap-5 ${loading && chosen ? 'opacity-50' : ''} ${products.length < 6 ? 'grid-cols-3 lg:grid-cols-5' : 'grid-flow-dense grid-cols-3 lg:grid-cols-6'}`}>
          {products.map((p, i) => {
            const big = large.includes(i);
            return (
              <li key={p._id} className={big ? 'col-span-2 row-span-2' : ''}>
                <Link to={`/product/${p.slug}`} className={`group relative block h-full overflow-hidden bg-white p-[3%] shadow-paper transition-transform duration-300 hover:z-10 hover:-translate-y-1 ${big ? '' : 'aspect-a4'}`}>
                  <span className="relative block h-full overflow-hidden">
                    <FadeImage src={p.images[0]?.url} alt={`${p.title} poster`} sizes={big ? '(min-width: 1024px) 400px, 62vw' : '(min-width: 1024px) 190px, 31vw'} />
                    <span className="absolute inset-x-0 bottom-0 hidden translate-y-2 bg-ink px-3 py-2.5 text-sm text-white opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 lg:block" aria-hidden="true">
                      <span className="block truncate font-bold">{p.title}</span><span className="text-mist">{rupees(p.price)}</span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-9 text-center"><Link to={chosen ? `/category/${chosen}` : `/collections/${spotlight.slug}`} className="btn-dark group">See all {chosen ? inner.find((c) => c.slug === chosen)?.name : `${spotlight.count} posters`} <ArrowRight size={16} className="nudge" aria-hidden="true" /></Link></p>
      </div>
    </section>
  );
}

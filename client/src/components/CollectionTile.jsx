import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { m } from 'framer-motion';
import { plural } from '../utils/format';
import Fan from './Fan';

/** A large tile on the home page: the best posters of a collection, its name and how many there are. */
export default function CollectionTile({ collection }) {
  const { name, slug, count, collage } = collection;
  return (
    <m.div initial={false} whileHover="open" animate="rest" className="h-full">
      <Link to={`/collections/${slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="px-4 pb-4 pt-8 sm:px-6 sm:pt-10">
          <Fan images={collage.slice(0, 4)} sizes="(min-width: 1024px) 180px, 24vw" />
        </div>
        <div className="relative mt-auto bg-surface px-4 pb-4 pt-2 sm:px-6 sm:pb-6">
          <h3 className="display text-[1.4rem] leading-[1.1] sm:text-[2rem]">{name}</h3>
          <p className="mt-1.5 flex items-center justify-between gap-2 text-sm text-ink-soft sm:text-base">
            {plural(count, 'poster')} <ArrowRight size={20} className="nudge-tile text-ink" aria-hidden="true" />
          </p>
        </div>
      </Link>
    </m.div>
  );
}

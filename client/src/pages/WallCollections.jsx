import { Link } from 'react-router-dom';
import { ArrowRight, LayoutGrid } from 'lucide-react';
import { WallThumb } from '../components/builder/WallThumb';
import { allWalls, wallPrices } from '../components/builder/walls';
import { Reveal } from '../components/Motion';
import PageLayout, { HeaderIcon } from '../components/PageLayout';
import { useStore } from '../context/StoreContext';
import { useWalls } from '../hooks/useWalls';
import { plural, rupees } from '../utils/format';

/** Every ready-made wall: room photos with frames, and the drawn layouts. Each opens in the wall builder. */
export default function WallCollections() {
  const { settings } = useStore();
  const { data, error } = useWalls();
  const walls = allWalls(data);
  const discount = data?.discount ?? 20;
  const card = (wall, i) => {
    const { price, full } = wallPrices(wall, {}, settings.prices, discount);
    return (
      <Reveal as="li" order={i % 3} key={wall.key}>
        <Link to={`/build-your-wall?wall=${wall.key}`} className="box box-press group block overflow-hidden">
          <WallThumb wall={wall} className="w-full border-b-2 border-ink" />
          <span className="flex items-end justify-between gap-3 p-4">
            <span className="min-w-0">
              <span className="display block truncate text-2xl">{wall.name}</span>
              <span className="text-sm text-ink-soft">{plural(wall.slots.length, 'poster')}</span>
            </span>
            <span className="text-right">
              {full && <span className="block text-xs text-ink-soft line-through tabular-nums">{rupees(full)}</span>}
              <span className="display text-2xl tabular-nums">{price ? rupees(price) : 'Soon'}</span>
            </span>
          </span>
          <span className="flex items-center justify-between border-t-2 border-ink bg-brand px-4 py-2.5 text-sm font-bold">Fill this wall <ArrowRight size={16} className="nudge-tile" aria-hidden="true" /></span>
        </Link>
      </Reveal>
    );
  };
  const rooms = walls.filter((w) => w.source === 'mockup');
  const drawn = walls.filter((w) => w.source === 'layout');
  return (
    <PageLayout
      crumbs={[['Wall collections', '/wall-collections']]}
      title="Wall collections"
      text={`Ready-made walls. Pick one, fill every frame with posters or your own photos, and get ${discount}% off the whole wall.`}
      side={<HeaderIcon icon={LayoutGrid} />}
      seo={{ description: `Ready-made poster walls for your room. Fill every frame with posters or your own photos and get ${discount}% off. Free delivery across India.` }}
    >
      <div className="wrap">
        {error && <p className="box p-6">The walls could not be loaded. Refresh the page to try again.</p>}
        {!data && !error && <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <li key={i} className="skeleton aspect-[1.1] !rounded-2xl" />)}</ul>}
        {rooms.length > 0 && (
          <section aria-labelledby="rooms">
            <h2 id="rooms" className="eyebrow">In a room</h2>
            <ul className="mt-3 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{rooms.map(card)}</ul>
          </section>
        )}
        {drawn.length > 0 && (
          <section aria-labelledby="layouts" className="mt-12">
            <h2 id="layouts" className="eyebrow">At real size, above a desk</h2>
            <ul className="mt-3 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{drawn.map(card)}</ul>
          </section>
        )}
      </div>
    </PageLayout>
  );
}

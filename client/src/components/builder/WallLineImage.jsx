import { LayoutGrid } from 'lucide-react';
import { useWalls } from '../../hooks/useWalls';
import { WallThumb } from './WallThumb';
import { allWalls } from './walls';

/** The picture of a wall in the cart: the layout with what is in each spot. spots come from the cart or the server's prices. */
export default function WallLineImage({ item, line, className = 'w-24' }) {
  const { data } = useWalls();
  const wall = allWalls(data).find((w) => w._id === item.wall?.id);
  const spots = item.spots || line?.wall?.slots || [];
  const pictures = Object.fromEntries(spots.filter((s) => s.image).map((s) => [s.n, { src: s.image, crop: s.crop }]));
  if (!wall) return <span className={`flex aspect-[1.3] shrink-0 items-center justify-center rounded bg-surface text-ink-soft ${className}`}><LayoutGrid size={20} aria-hidden="true" /></span>;
  return <WallThumb wall={wall} pictures={pictures} className={`shrink-0 self-start rounded-md border border-ink/20 ${className}`} />;
}

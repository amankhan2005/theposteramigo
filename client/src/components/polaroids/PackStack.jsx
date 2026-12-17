import { imageUrl } from '../../utils/image';
import Polaroid from './Polaroid';

const TILT = ['-rotate-[9deg] -translate-x-[16%]', 'rotate-[7deg] translate-x-[14%] translate-y-[4%]', '-rotate-2 translate-y-[2%]'];

/** A small pile of the customer's polaroids, for the cart and for orders. prints is [{ url, crop, filter }]. */
export default function PackStack({ format, prints, className = '' }) {
  const top = prints.slice(0, 3);
  return (
    <div className={`relative ${className}`} role="img" aria-label="Your polaroids">
      {top.map((p, i) => (
        <div key={i} className={`absolute inset-0 m-auto h-fit w-[72%] ${TILT[TILT.length - top.length + i]}`}><Polaroid format={format} src={imageUrl(p.url, 320)} crop={p.crop} filter={p.filter} /></div>
      ))}
    </div>
  );
}

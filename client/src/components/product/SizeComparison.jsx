import { inches, isSplit, printSize, sheetOf } from '../../config/mockup';
import { rupees } from '../../utils/format';
import { shortName } from '../../utils/sizes';
import Modal from '../Modal';
import Poster from '../Poster';

/**
 * Every size of this poster side by side, at true scale to each other. Split sets are stacked, because they are wide.
 * The chosen one is outlined. label is off for thumbnails.
 */
export default function SizeComparison({ src, sizes, value, label = true }) {
  const split = isSplit(sizes[0]);
  const prints = sizes.map((size) => ({ size, ...printSize({ size }) }));
  const total = split ? prints.reduce((sum, p) => sum + p.h, 0) : prints.reduce((sum, p) => sum + p.totalW, 0);
  // One inch, as a share of the box. cqmin is 1% of its shorter side, so this fits a square and a wide box.
  const unit = split ? Math.min(74 / total, 60 / Math.max(...prints.map((p) => p.totalW))) : 78 / total;
  return (
    <div className="size-box flex h-full w-full items-center justify-center bg-surface">
      <ul className={split ? 'grid gap-[5cqmin]' : 'flex items-end justify-center gap-[3cqmin]'}>
        {prints.map(({ size, totalW }) => (
          <li key={size} className={split && label ? 'grid grid-cols-[auto_1fr] items-center gap-[4cqmin]' : 'text-center'}>
            <div className={split ? 'flex justify-end' : ''} style={split ? { width: `${Math.max(...prints.map((p) => p.totalW)) * unit}cqmin` } : undefined}>
              <div className={size === value && label ? 'outline outline-[3px] outline-offset-4 outline-brand' : ''} style={{ width: `${totalW * unit}cqmin` }}>
                <Poster src={src} size={size} alt="" sizes="240px" gap="1.5%" />
              </div>
            </div>
            {label && (
              <p className={`whitespace-nowrap text-xs leading-tight sm:text-sm ${split ? '' : 'mt-[2.2cqmin]'}`}>
                <span className={size === value ? 'font-bold' : 'font-medium'}>{split ? `3 × ${shortName(size)}` : shortName(size)}</span>
                <span className="block text-[.6875rem] text-ink-soft sm:text-xs">{inches(size)}</span>
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "Size guide": the comparison and a table with inches, centimetres and prices. */
export function SizeGuide({ src, options, value, onClose }) {
  const split = isSplit(options[0].size);
  return (
    <Modal title="Size guide" onClose={onClose}>
      <div className="aspect-[4/3] overflow-hidden rounded-xl"><SizeComparison src={src} sizes={options.map((o) => o.size)} value={value} /></div>
      <table className="mt-5 w-full text-left text-sm sm:text-base">
        <thead><tr className="border-b border-ink"><th scope="col" className="py-2">{split ? 'Each panel' : 'Size'}</th><th scope="col" className="py-2">Inches</th><th scope="col" className="py-2">Centimetres</th><th scope="col" className="py-2 text-right">Price</th></tr></thead>
        <tbody>
          {options.map(({ size, price }) => (
            <tr key={size} className={`border-b border-line ${size === value ? 'font-bold' : ''}`}>
              <td className="py-2.5">{shortName(size)}</td><td className="py-2.5">{inches(size).replace(' in', '')}</td><td className="py-2.5">{sheetOf(size).cm.replace(' cm', '')}</td><td className="py-2.5 text-right tabular-nums">{rupees(price)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm text-ink-soft">Width × height.{split ? ' A set is three of these panels.' : ''} Frames are not included.</p>
    </Modal>
  );
}

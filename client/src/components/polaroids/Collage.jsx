import { useStore } from '../../context/StoreContext';
import { SamplePolaroid } from './Polaroid';
import { samplesOr } from './samples';

// How the polaroids lie on the table: top %, turn. Two rows, each in the middle, in an area of 100 × 66
const LIE = [[[4, -7], [0, 4], [4, -4], [1, 7]], [[53, 5], [54, -6], [52, 4], [53, -5]]];
const place = (i, count) => {
  const first = Math.ceil(count / 2);
  const [row, n, inRow] = i < first ? [0, i, first] : [1, i - first, count - first];
  return { left: 50 - inRow * 12.5 + n * 25 + 1 + row, top: LIE[row][n][0], turn: LIE[row][n][1] };
};
const STANDARD = { widthIn: 3.5, heightIn: 4.2, ratio: 1 };

const Tag = () => <span className="absolute -right-1.5 -top-1.5 z-10 rounded-full bg-ink px-2 py-0.5 text-xs font-medium text-white ring-1 ring-white/30">Sample</span>;

/**
 * Example polaroids, scattered on computers and in a row that scrolls on phones. They straighten when the mouse is over them.
 * They only show the look: nothing here can be bought.
 */
export default function Collage({ samples, className = '' }) {
  const { settings } = useStore();
  const format = settings.polaroids || STANDARD;
  const list = samplesOr(samples).slice(0, 8);
  return (
    <div className={className} role="group" aria-label="Examples of our polaroids">
      <ul className="no-scrollbar -mx-4 flex gap-5 overflow-x-auto px-5 pb-6 pt-4 sm:-mx-6 sm:px-7 lg:hidden">
        {list.map((s, i) => <li key={s._id} className="relative w-[38vw] max-w-[10.5rem] shrink-0" style={{ rotate: `${place(i, list.length).turn / 2.5}deg` }}><Tag /><SamplePolaroid sample={s} format={format} caption={s.caption} sizes="170px" /></li>)}
      </ul>
      <ul className="relative hidden aspect-[100/66] w-full lg:block">
        {list.map((s, i) => {
          const { left, top, turn } = place(i, list.length);
          return (
            <li key={s._id} className="absolute w-[23%] transition duration-300 hover:z-10 hover:!rotate-0 hover:scale-105" style={{ left: `${left}%`, top: `${top}%`, rotate: `${turn}deg` }}>
              <Tag /><SamplePolaroid sample={s} format={format} caption={s.caption} sizes="180px" />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

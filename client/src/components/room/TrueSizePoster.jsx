import { printSize } from '../../config/mockup';
import { BORDER_IN, SPLIT_GAP_IN } from '../../config/room';
import CropPicture from '../CropPicture';
import FadeImage from '../FadeImage';
import RoomWall, { hangBox, Tape } from './RoomWall';

/** The widest and tallest of the sizes that may be chosen, so the room stays still and only the poster changes. */
const fitOf = (sizes, landscape) => {
  const all = sizes.map((size) => printSize({ size, landscape }));
  return { w: Math.max(...all.map((p) => p.totalW)), h: Math.max(...all.map((p) => p.h)) };
};

/**
 * One poster (or a split set) at its real size on the true-size wall, with a thin white border and a soft shadow.
 * tape adds the measuring lines. fit lists every size that may be chosen. crop is for customers' own photos.
 */
export default function TrueSizePoster({ src, alt, crop, size = 'a4', landscape = false, fit = [size], tape = true, aspect = 1, eager = false, sizes = '50vw', className = '' }) {
  const print = printSize({ size, landscape });
  const box = hangBox({ w: print.totalW, h: print.h });
  const percent = (n, of) => `${(n / of) * 100}%`;
  return (
    <RoomWall
      fit={fitOf(fit, landscape)}
      aspect={aspect}
      className={className}
      label={alt}
      over={tape ? (view) => <Tape key={`${size} ${landscape}`} box={box} scale={view.w} /> : undefined}
    >
      {(place) => (
        <div className="absolute flex transition-[left,top,width,height] duration-300 ease-out" style={{ ...place(box), gap: percent(SPLIT_GAP_IN, print.totalW) }}>
          {Array.from({ length: print.panels }, (_, i) => (
            <div key={i} className="wall-print relative min-w-0 flex-1 bg-white" style={{ padding: `${(BORDER_IN / print.w) * 100}%` }}>
              <div className="relative h-full w-full overflow-hidden">
                {crop ? <CropPicture src={src} crop={crop} alt={i === 0 ? alt : ''} panel={i} panels={print.panels} /> : (
                  <div className="absolute inset-y-0" style={{ width: `${print.panels * 100}%`, left: `${-100 * i}%` }}>
                    <FadeImage src={src} alt={i === 0 ? alt : ''} eager={eager} sizes={sizes} />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </RoomWall>
  );
}

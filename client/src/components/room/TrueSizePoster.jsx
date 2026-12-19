import { printSize } from '../../config/mockup';
import { BORDER_IN, SPLIT_GAP_IN } from '../../config/room';
import CropPicture from '../CropPicture';
import FadeImage from '../FadeImage';
import RoomWall, { hangBox, Tape } from './RoomWall';

/**
 * One poster (or a split set) at its real size on the true-size wall, with a thin white border and a soft shadow.
 * The camera zooms so the chosen size fills about 60 % of the picture, and glides when the size changes; the
 * monitor (about 31 in wide) stays in view as the guide. tape adds the measuring lines. crop is for customers' photos.
 */
export default function TrueSizePoster({ src, alt, crop, size = 'a4', landscape = false, tape = true, aspect = 1, eager = false, small = false, sizes = '50vw', className = '' }) {
  const print = printSize({ size, landscape });
  const content = { w: print.totalW, h: print.h };
  const box = hangBox(content, { zoom: true });
  const percent = (n, of) => `${(n / of) * 100}%`;
  return (
    <RoomWall
      fit={content}
      zoom
      aspect={aspect}
      small={small}
      eager={eager}
      className={className}
      label={alt}
      over={tape ? (view) => <Tape key={`${size} ${landscape}`} box={box} scale={view.w} /> : undefined}
    >
      {(place) => (
        <div className="print-box absolute flex" style={{ ...place(box), gap: percent(SPLIT_GAP_IN, print.totalW) }}>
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

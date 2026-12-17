import { useRef, useState } from 'react';
import { ArrowRight, LoaderCircle, Upload } from 'lucide-react';
import camera from '../../assets/sections/example-camera.webp';
import headphones from '../../assets/sections/example-headphones.webp';
import ivy from '../../assets/sections/example-ivy.webp';
import { IMAGE_TYPES } from '../../utils/files';
import { usePhotoPoster } from './usePhotoPoster';

/** Hidden file input + drag and drop. Returns props for the drop area and a function that opens the file picker. */
export function usePhotoInput() {
  const { choose } = usePhotoPoster();
  const input = useRef(null);
  const [over, setOver] = useState(false);
  return {
    over,
    browse: () => input.current.click(),
    area: {
      onDragOver: (e) => { e.preventDefault(); setOver(true); },
      onDragLeave: (e) => !e.currentTarget.contains(e.relatedTarget) && setOver(false),
      onDrop: (e) => { e.preventDefault(); setOver(false); choose(e.dataTransfer.files[0]); },
    },
    field: <input ref={input} type="file" accept={IMAGE_TYPES.join(',')} className="hidden" data-testid="file" aria-label="Choose a photo" onChange={(e) => { choose(e.target.files[0]); e.target.value = ''; }} />,
  };
}

/** A dashed outline that starts to move while a photo is held over it. Drawn as an SVG, because CSS borders cannot move. */
const MovingDashes = ({ over }) => (
  <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden" aria-hidden="true">
    <rect x="1.5" y="1.5" rx="12" className={`dashes ${over ? 'dashes-on' : ''}`} />
  </svg>
);

const EXAMPLES = [[camera, 'A camera on a shelf', true], [ivy, 'Ivy in a white pot'], [headphones, 'Headphones on a wall']];

/** The empty state. examples adds three "photo to poster" tiles. */
export default function PhotoDrop({ browse, over, examples = false, className = '', children }) {
  const { opening, problem } = usePhotoPoster();
  return (
    <div className={`relative flex flex-col items-center justify-center overflow-hidden rounded-xl text-center text-ink transition-colors duration-200 ${over ? 'bg-brand/20' : 'bg-surface'} ${className}`}>
      {children}
      <MovingDashes over={over} />
      <button type="button" onClick={browse} className="group relative flex w-full flex-1 flex-col items-center justify-center px-5 py-8 focus-visible:rounded-xl">
        <span className={`flex h-16 w-16 items-center justify-center rounded-full bg-brand transition-transform duration-300 ${over ? 'scale-110' : 'group-hover:-translate-y-1'}`}>
          {opening ? <LoaderCircle size={24} className="animate-spin" aria-hidden="true" /> : <Upload size={24} aria-hidden="true" />}
        </span>
        <span className="mt-4 text-xl font-bold">{over ? 'Let go to see your poster' : <><span className="lg:hidden">Choose a photo</span><span className="hidden lg:inline">Drop your photo here or <span className="underline decoration-brand decoration-[3px] underline-offset-4">browse</span></span></>}</span>
        <span className="mt-1.5 text-sm text-ink-soft">JPG, PNG or WebP, up to 10 MB</span>
        {problem?.where === 'photo' && <span key={problem.id} role="alert" className="mt-3 animate-shake text-sm font-medium text-error">{problem.text}</span>}
      </button>
      {examples && (
        <ul className="relative grid w-full max-w-xl grid-cols-3 gap-3 px-5 pb-6 sm:gap-6 sm:pb-9" aria-label="Examples">
          {EXAMPLES.map(([src, alt, wide]) => (
            <li key={src} className="flex items-center justify-center gap-1.5 sm:gap-2.5">
              <img src={src} alt={`${alt}, as a photo`} loading="lazy" className="h-9 w-9 rounded object-cover opacity-80 sm:h-12 sm:w-12" />
              <ArrowRight size={16} className="shrink-0 text-ink-soft" aria-hidden="true" />
              <span className={`block bg-white p-[3px] shadow-paper sm:p-1 ${wide ? 'w-14 sm:w-24' : 'w-10 sm:w-16'}`}><img src={src} alt="The same photo, as a poster" loading="lazy" className={`w-full object-cover ${wide ? 'aspect-[1.414]' : 'aspect-a4'}`} /></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

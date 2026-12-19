import { Link } from 'react-router-dom';
import { ArrowRight, ImagePlus } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { rupees } from '../../utils/format';
import { Reveal } from '../Motion';
import { SizePills } from '../SizeCards';
import { FrameDrop, usePhotoInput } from './PhotoDrop';
import { AddButton, QualityMeter, RightsCheck, UploadProblem } from './PosterOptions';
import PosterStage from './PosterStage';
import { usePhotoPoster } from './usePhotoPoster';

/** "Your photo, as a poster" on the home page: the Custom Print tool in a small size. */
export default function HomePhotoTool() {
  const { settings } = useStore();
  const { photo, size, setSize, price, progress } = usePhotoPoster();
  const { browse, over, area, field } = usePhotoInput();
  return (
    <div data-poster className="grid items-center gap-x-12 gap-y-8 md:grid-cols-2 lg:gap-x-20">
      <Reveal order={1} className="md:order-2" {...area}>
        {field}
        {photo ? <PosterStage dark tabs={['room', 'print', 'size']} className={`aspect-square ${over ? 'ring-4 ring-brand' : ''}`} /> : <FrameDrop browse={browse} over={over} className="aspect-square" />}
      </Reveal>

      <Reveal className="md:order-1">
        <h2 className="section-title">Your <span className="whitespace-nowrap"><span className="mark">photo</span>,</span> as a poster</h2>
        <p className="mt-4 max-w-md text-mist">{photo ? 'Drag to place it, pick a size, and see it on a wall.' : 'Choose a photo and see it as a poster straight away. Free delivery across India.'}</p>
        <div className="mt-6 max-w-md"><SizePills dark name="home-size" value={size} onChange={setSize} prices={settings.prices} /></div>
        {photo ? (
          <div className="mt-6 max-w-md space-y-5">
            <QualityMeter dark />
            <RightsCheck />
            <UploadProblem />
            <p className="flex items-baseline justify-between border-t border-white/20 pt-4"><span className="text-mist">Price</span><span key={price} className="animate-rise text-3xl font-bold tabular-nums">{rupees(price)}</span></p>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
              <AddButton />
              <Link to="/custom" className="btn-on-dark group">More options <ArrowRight size={16} className="nudge" aria-hidden="true" /></Link>
            </div>
            <button type="button" onClick={browse} disabled={progress !== null} className="link inline-flex items-center gap-2 text-sm"><ImagePlus size={16} aria-hidden="true" /> Change photo</button>
          </div>
        ) : (
          <Link to="/custom" className="link group mt-6 inline-flex items-center gap-1.5">Open the full poster maker <ArrowRight size={16} className="nudge" aria-hidden="true" /></Link>
        )}
      </Reveal>
    </div>
  );
}

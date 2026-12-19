import { useNavigate } from 'react-router-dom';
import { Columns3, ImagePlus, RefreshCcw, ShieldCheck, Truck, Upload } from 'lucide-react';
import BottomBar from '../components/BottomBar';
import { InstagramIcon } from '../components/BrandIcons';
import { FrameDrop, usePhotoInput } from '../components/custom/PhotoDrop';
import { AddButton, QualityMeter, RightsCheck, UploadProblem } from '../components/custom/PosterOptions';
import PosterStage from '../components/custom/PosterStage';
import { usePhotoPoster } from '../components/custom/usePhotoPoster';
import { Item, Reveal } from '../components/Motion';
import PageLayout, { HeaderIcon } from '../components/PageLayout';
import QtyStepper from '../components/QtyStepper';
import SizeCards from '../components/SizeCards';
import { useStore } from '../context/StoreContext';
import { fileSize } from '../utils/files';
import { plural, rupees } from '../utils/format';
import { priceFrom, sizeLabel } from '../utils/sizes';

const Step = ({ n, title, children, action, on = false }) => (
  <Item as="section" className="box p-5" aria-label={title}>
    <div className={`flex items-center gap-3 ${children ? 'mb-4' : ''}`}>
      <span className={`step-num ${on ? 'step-num-on' : ''}`} aria-hidden="true">{n}</span>
      <h2 className="flex-1 text-lg">{title}</h2>
      {action}
    </div>
    {children}
  </Item>
);

const TRUST = [[Truck, 'Free delivery'], [ShieldCheck, 'Secure payment'], [RefreshCcw, 'Replacement if damaged']];

export default function CustomPrint() {
  const { settings } = useStore();
  const { prices } = settings;
  const navigate = useNavigate();
  const { photo, size, setSize, qty, setQty, price, addToCart, busy } = usePhotoPoster();
  const { browse, over, area, field } = usePhotoInput();

  const buyNow = async (e) => {
    if (await addToCart(e.currentTarget, { open: false })) navigate('/checkout', { state: { buyNow: true } });
  };

  return (
    <PageLayout
      crumbs={[['Your photo as a poster', '/custom']]} title={<>Your photo as a <span className="mark">poster</span></>} side={<HeaderIcon icon={ImagePlus} />}
      text="Upload a photo, place it the way you like, and see it on a wall before you order."
      seo={{ title: 'Print your own poster', description: `Upload your photo and get it printed as a poster in Pocket (A6), A5, A4, A3 or 13 × 19 inches, from ${rupees(priceFrom(prices, settings))}. Free delivery across India.` }}
    >
      <div data-poster className="wrap mt-6 grid gap-8 lg:grid-cols-[3fr_2fr] lg:gap-12">
        <Reveal kind="scaleIn" className="lg:sticky lg:top-24 lg:self-start" {...area}>
          {field}
          {photo
            ? <PosterStage className={`aspect-square transition-shadow ${over ? 'ring-4 ring-brand' : ''}`} />
            : <FrameDrop browse={browse} over={over} className="aspect-square" />}
        </Reveal>

        <Reveal kind="stagger" className="space-y-4">
          <Step n="1" title="Upload" on={!photo}>
            {photo ? (
              <div className="flex items-center gap-4">
                <img src={photo.url} alt="" className="h-16 w-16 rounded-lg object-cover" />
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{photo.name}</p><p className="text-sm text-ink-soft">{fileSize(photo.file.size)}</p></div>
                <button type="button" className="btn-outline btn-sm shrink-0" onClick={browse} disabled={busy}><ImagePlus size={16} aria-hidden="true" /> Change</button>
              </div>
            ) : (
              <button type="button" className="btn-dark w-full" onClick={browse}><Upload size={16} aria-hidden="true" /> Choose a photo</button>
            )}
          </Step>

          <Step n="2" title="Choose size" on={Boolean(photo)}>
            <SizeCards value={size} onChange={setSize} prices={prices} />
            <label className={`pressable focus-ring-within mt-3 flex cursor-pointer items-center gap-3 rounded-xl border bg-white p-3 text-sm transition ${size === 'split' ? 'border-ink' : 'border-line hover:border-ink/50'}`}>
              <input type="radio" name="size" value="split" checked={size === 'split'} onChange={() => setSize('split')} className="sr-only" />
              <Columns3 size={20} className="shrink-0" aria-hidden="true" />
              <span className="flex-1">Or split it across three A4 panels</span><strong className="tabular-nums">{rupees(prices.customSplit)}</strong>
            </label>
          </Step>

          <Step n="3" title="Quantity" action={<QtyStepper value={qty} onChange={setQty} />} />

          <Step n="4" title="Quality check"><QualityMeter /></Step>

          <Step n="5" title="Your permission"><RightsCheck /></Step>

          <Item className="box bg-brand/10 p-5">
            <div className="flex items-end justify-between">
              <p className="leading-tight"><span className="block font-bold">{sizeLabel({ size }, { long: true })}</span><span className="text-sm text-ink-soft">{plural(qty, 'poster')}, free delivery</span></p>
              <p key={price} className="animate-rise text-4xl font-bold tabular-nums" data-testid="price">{rupees(price)}</p>
            </div>
            <div className="mt-4 space-y-3">
              <UploadProblem />
              <AddButton dark className="btn-pop w-full" />
              {settings.websiteOrdersEnabled
                ? <button type="button" className="btn-primary btn-pop w-full" onClick={buyNow} disabled={busy}>Buy now</button>
                : <button type="button" className="btn-primary btn-pop w-full" onClick={(e) => addToCart(e.currentTarget)} disabled={busy}><InstagramIcon size={18} /> Order on Instagram</button>}
            </div>
            <ul className="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center text-xs text-ink-soft">
              {TRUST.map(([Icon, text]) => <li key={text} className="flex flex-col items-center gap-1.5"><Icon size={20} className="text-ink" aria-hidden="true" /> {text}</li>)}
            </ul>
            <p className="mt-4 text-center text-xs text-ink-soft">Combo offers count your own photos too. Minimum order {rupees(settings.minOrder)}.</p>
          </Item>
        </Reveal>
      </div>

      <BottomBar>
        <p className="shrink-0 leading-tight"><span className="block text-lg font-bold tabular-nums">{rupees(price)}</span><span className="text-xs text-ink-soft">{sizeLabel({ size })}{qty > 1 && ` × ${qty}`}</span></p>
        {photo ? <AddButton dark className="flex-1" /> : <button type="button" className="btn-primary flex-1" onClick={browse}><Upload size={16} aria-hidden="true" /> Choose a photo</button>}
      </BottomBar>
    </PageLayout>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ImagePlus, Plus, Upload, X } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import { useFileDrop } from '../../hooks/useFileDrop';
import { useReorder } from '../../hooks/useReorder';
import { cropTo } from '../../utils/crop';
import { IMAGE_TYPES } from '../../utils/files';
import { plural } from '../../utils/format';
import { PACK, polaroidLayout } from '../../utils/polaroid';
import BottomBar from '../BottomBar';
import { MovingDashes } from '../custom/PhotoDrop';
import { PackButtons, PackPanel, PackProgress } from './PackPanel';
import PackPreview from './PackPreview';
import { countOf, toSave, usePacks } from './packStore';
import PhotoCard, { dpiOf } from './PhotoCard';
import PhotoEditor from './PhotoEditor';

// iPhones turn HEIC photos into JPEG by themselves, but only when we do not ask for HEIC
const isApple = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ACCEPT = isApple ? IMAGE_TYPES : [...IMAGE_TYPES, 'image/heic', 'image/heif', '.heic', '.heif'];

/** Upload, arrange and edit the photos of a pack. Show it only when the settings have arrived. */
export default function Builder() {
  const { settings } = useStore();
  const rules = settings.polaroids;
  const { packSize, price, widthIn, heightIn, ratio } = rules;
  const format = { widthIn, heightIn, ratio };
  const packs = usePacks(settings);
  const { pack, count, notice, skipped } = packs;
  const { items, savePack } = useCart();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(null); // photo id
  const [preview, setPreview] = useState(false);
  const top = useRef(null);
  const { browse, over, area, field } = useFileDrop(packs.add, { accept: ACCEPT, multiple: true, label: 'Choose your photos' });
  const { list, dragged, handle } = useReorder(pack.photos.map((p) => p.id), packs.reorder);

  // "Edit pack" in the cart opens that pack here
  const edit = params.get('edit');
  useEffect(() => {
    if (!edit) return;
    const item = items.find((i) => i.packId === edit);
    if (item) packs.edit(item);
    setParams({}, { replace: true });
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: 'instant' }));
  }, [edit]); // eslint-disable-line react-hooks/exhaustive-deps

  const photoWidthIn = polaroidLayout(format).photo.w;
  const isLow = (photo) => Boolean(photo.url) && dpiOf(photo, format, photoWidthIn) < 150;
  const uploading = pack.photos.filter((p) => p.status === 'opening' || p.status === 'uploading').length;
  const failed = pack.photos.filter((p) => p.status === 'failed').length;

  const addToCart = () => {
    const say = (where, text) => {
      packs.complain(where, text);
      document.getElementById('pack')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    if (failed) return say('photos', `${plural(failed, 'photo')} did not upload. Try again or remove ${failed === 1 ? 'it' : 'them'}.`);
    if (uploading) return say('photos', `One moment: ${plural(uploading, 'photo')} still uploading.`);
    if (!packs.agreed) return say('rights', 'Please tick this box to go on.');
    const photos = pack.photos.map((p) => ({ ...toSave(p), url: p.remote, crop: cropTo(p, p.view, ratio) }));
    savePack({ isCustom: true, size: PACK, packId: pack.id, title: `Custom polaroids (${packSize})`, price, qty: 1, format, photos });
    return packs.close(pack.id);
  };

  const at = pack.photos.findIndex((p) => p.id === editing);
  const current = pack.photos[at];
  const canEdit = (p) => p?.url;
  const bar = { count, packSize, price, pack, uploading, onBrowse: browse, onFill: packs.fill, onAdd: addToCart };
  const empty = !pack.photos.length;
  return (
    <section id="builder" ref={top} className="wrap scroll-mt-20 pt-8 lg:scroll-mt-24 lg:pt-12" aria-label="Your polaroid pack" {...area}>
      {field}
      {(packs.packs.length > 1 || (!empty && count >= packSize)) && (
        <div className="no-scrollbar -mx-4 mb-5 flex items-center gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6" role="tablist" aria-label="Packs">
          {packs.packs.map((p, i) => <button key={p.id} type="button" role="tab" aria-selected={p.id === pack.id} onClick={() => packs.open(p.id)} className={`chip gap-1.5 ${p.id === pack.id ? 'chip-on' : ''}`}>Pack {i + 1} <span className="font-normal tabular-nums">({countOf(p)}/{packSize})</span></button>)}
          {!empty && <button type="button" onClick={packs.startNew} className="chip gap-1.5 !border-dashed"><Plus size={16} aria-hidden="true" /> New pack</button>}
        </div>
      )}
      {(notice || skipped.length > 0) && (
        <div role="alert" className="mb-5 flex animate-rise items-start gap-3 rounded-xl border border-ink bg-white p-4 text-sm">
          <div className="min-w-0 flex-1 space-y-1">
            {notice && <p>{notice}</p>}
            {skipped.length > 0 && <p className="break-words"><strong>{plural(skipped.length, 'file')} left out:</strong> {skipped.slice(0, 4).map((s) => `${s.name} (${s.problem})`).join(', ')}{skipped.length > 4 && ` and ${skipped.length - 4} more`}.</p>}
          </div>
          <button type="button" className="icon-btn -m-2 shrink-0" onClick={packs.clearNotice} aria-label="Close message"><X size={20} /></button>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:gap-10">
        <div className="min-w-0">
          {empty ? (
            <div className={`relative flex min-h-[24rem] flex-col overflow-hidden rounded-xl text-center transition-colors duration-200 lg:min-h-[30rem] ${over ? 'bg-brand/20' : 'bg-surface'}`}>
              <MovingDashes over={over} />
              <button type="button" onClick={browse} className="group flex flex-1 flex-col items-center justify-center px-5 py-10 focus-visible:rounded-xl">
                <span className={`flex h-16 w-16 items-center justify-center rounded-full bg-brand transition-transform duration-300 ${over ? 'scale-110' : 'group-hover:-translate-y-1'}`}><Upload size={24} aria-hidden="true" /></span>
                <span className="mt-5 text-2xl font-bold">{over ? 'Let go to add your photos' : <><span className="lg:hidden">Choose your photos</span><span className="hidden lg:inline">Drop your photos here or <span className="underline decoration-brand decoration-[3px] underline-offset-4">browse</span></span></>}</span>
                <span className="mt-2 max-w-sm text-ink-soft">Pick up to {packSize} at once. Fewer is fine too: you can print some of them more than once.</span>
                <span className="mt-4 text-sm text-ink-soft">JPG, PNG, WebP or HEIC, up to 10 MB each</span>
              </button>
            </div>
          ) : (
            <ul ref={list} className={`relative grid grid-cols-2 gap-x-5 gap-y-7 rounded-xl p-1.5 transition-shadow sm:grid-cols-3 sm:gap-x-7 xl:grid-cols-4 ${over ? 'ring-4 ring-brand' : ''}`} aria-label={`Pack ${packs.packs.indexOf(pack) + 1}`}>
              {pack.photos.map((p, i) => (
                <PhotoCard
                  key={p.id} photo={p} n={i + 1} format={format} low={isLow(p)} room={Math.max(0, packSize - count)} dragged={dragged === p.id} handle={handle(p.id)}
                  onEdit={() => setEditing(p.id)} onRemove={() => packs.remove(p.id)} onRetry={() => packs.retry(p.id)} onCopies={(n) => packs.setCopies(p.id, n)}
                />
              ))}
              {pack.photos.length < packSize && (
                <li>
                  <button type="button" onClick={browse} className="flex w-full flex-col items-center justify-center gap-2 rounded border-2 border-dashed border-ink/30 px-2 text-sm font-medium transition hover:border-ink hover:bg-surface" style={{ aspectRatio: `${widthIn} / ${heightIn}` }}><ImagePlus size={24} aria-hidden="true" /> Add photos</button>
                </li>
              )}
            </ul>
          )}
        </div>
        <PackPanel {...bar} agreed={packs.agreed} setAgreed={packs.setAgreed} problem={packs.problem} repeats={pack.photos.some((p) => p.copies > 1)} onReset={packs.noRepeats} onPreview={() => setPreview(true)} />
      </div>

      <BottomBar tall>
        <div className="w-full space-y-2.5"><PackProgress small count={count} packSize={packSize} price={price} /><div className="flex gap-2"><PackButtons small {...bar} /></div></div>
      </BottomBar>

      {canEdit(current) && (
        <PhotoEditor
          key={current.id} photo={current} n={at + 1} total={pack.photos.length} format={format} rules={rules} low={isLow(current)} accept={ACCEPT} actions={packs}
          onStep={(way) => canEdit(pack.photos[at + way]) && setEditing(pack.photos[at + way].id)} onClose={() => setEditing(null)}
        />
      )}
      {preview && <PackPreview pack={pack} packSize={packSize} format={format} onClose={() => setPreview(false)} />}
    </section>
  );
}

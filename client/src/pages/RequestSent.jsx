import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Copy, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import { InstagramIcon, WhatsAppIcon } from '../components/BrandIcons';
import DrawnTick from '../components/DrawnTick';
import { Reveal } from '../components/Motion';
import Seo from '../components/Seo';
import { EmptyState } from '../components/States';
import { INSTAGRAM, rupees } from '../utils/format';
import { copyText, INSTAGRAM_HANDLE } from '../utils/instagramOrder';
import { lastSentRequest } from '../utils/requestSent';

/** After an Instagram or WhatsApp order: the code, what was sent, and the buttons to open the chat again. */
export default function RequestSent() {
  const { state } = useLocation();
  const [sent] = useState(() => state?.request ? state : lastSentRequest());
  if (!sent?.request) {
    return (
      <>
        <Seo title="Order request" noindex />
        <EmptyState icon={ShoppingBag} title="No order request here" action={<Link to="/shop" className="btn-primary">Browse posters</Link>}>Add posters to your cart, then choose Order on Instagram.</EmptyState>
      </>
    );
  }
  const r = sent.request;
  const insta = sent.channel === 'instagram';
  const copy = async () => {
    if (await copyText(insta ? sent.dm : sent.whatsapp)) toast.success('Copied. Paste it in the chat.', { id: 'req-copy' });
    else toast.error('Copying did not work here. Select the message below and copy it yourself.', { id: 'req-copy' });
  };
  // A fresh tap: copies again and opens the chat, for when the browser blocked it the first time
  const open = () => { if (insta) copyText(sent.dm); };
  return (
    <div className="wrap max-w-2xl py-10 sm:py-14">
      <Seo title="Order request sent" noindex />
      <div className="text-center">
        <DrawnTick />
        <Reveal order={4}>
          <h1 className="page-title mt-6">Request {r.code} sent to The Poster Amigo</h1>
          <p className="mx-auto mt-3 max-w-lg text-ink-soft">
            {insta
              ? <>We&rsquo;ll confirm it in your Instagram DM. {sent.copied ? 'Your message is copied: paste it in our chat and press send.' : 'Copy the message below and send it to us.'}</>
              : 'Press send in WhatsApp and we will confirm your order there.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a href={sent.target} target="_blank" rel="noreferrer" onClick={open} className="btn-primary">
              {insta ? <><InstagramIcon size={20} /> {sent.opened ? 'Open Instagram again' : 'Open Instagram'}</> : <><WhatsAppIcon size={20} /> {sent.opened ? 'Open WhatsApp again' : 'Open WhatsApp'}</>}
            </a>
            <button type="button" className="btn-outline" onClick={copy}><Copy size={16} aria-hidden="true" /> Copy message</button>
          </div>
        </Reveal>
      </div>
      <Reveal className="card mt-8 p-5 sm:p-6">
        <h2 className="text-lg">Your message</h2>
        <pre className="mt-2 max-h-48 select-all overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-surface p-3 font-sans text-sm">{insta ? sent.dm : sent.whatsapp}</pre>
        {insta && <p className="mt-2 text-sm text-ink-soft">Instagram did not open? Message us at <a href={INSTAGRAM} target="_blank" rel="noreferrer" className="link">{INSTAGRAM_HANDLE}</a>.</p>}
      </Reveal>
      <Reveal className="card mt-4 p-5 sm:p-6">
        <h2 className="text-lg">Your order</h2>
        <ul className="mt-3 divide-y divide-line">
          {r.items.map((l, i) => (
            <li key={i} className="flex justify-between gap-4 py-2.5 text-sm">
              <span>
                <strong className="font-semibold">{l.title}</strong>{l.code && <span className="text-ink-soft"> ({l.code})</span>}
                <span className="block text-ink-soft">{[l.sizeName, `× ${l.qty}`].filter(Boolean).join(' ')}</span>
                {l.slots?.length > 0 && <span className="block text-xs text-ink-soft">{l.slots.map((s) => `${s.n}. ${s.title}`).join(', ')}</span>}
              </span>
              <span className="whitespace-nowrap">{rupees(l.price * l.qty)}</span>
            </li>
          ))}
        </ul>
        {r.discount > 0 && <p className="flex justify-between border-t border-line pt-2.5 text-sm text-success"><span>Offers</span><span>−{rupees(r.discount)}</span></p>}
        <p className="mt-1 flex justify-between border-t border-line pt-2.5 font-bold"><span>Total</span><span>{rupees(r.total)}</span></p>
        <p className="mt-3 text-xs text-ink-soft">Nothing has been charged. We confirm the price, delivery and payment with you in the chat.</p>
      </Reveal>
      <p className="mt-6 text-center"><Link to="/shop" className="link">Continue shopping</Link></p>
    </div>
  );
}

import { rupees } from './format';
import { sizeLabel } from './sizes';

/** Where customers send their order while website checkout is switched off. */
export const INSTAGRAM_DM = 'https://ig.me/m/theposteramigo';
export const INSTAGRAM_HANDLE = '@theposteramigo';
export const ORDERS_NOTE = 'We’re taking orders on Instagram right now. Add posters to your cart and send us the list.';

/**
 * The order as a DM, built only from the cart and the totals the server worked out.
 *   1. Batman Dark Knight (TPA-0142) – A4 × 2 – ₹178
 */
export function orderMessage({ items, totals, name }) {
  const lines = items
    .map((item) => ({ item, line: totals?.lines[item.key] }))
    .filter(({ line }) => !line || line.available)
    .map(({ item, line }, i) => {
      const price = (line?.price ?? item.price) * item.qty;
      const size = `${sizeLabel(item)} × ${item.qty}`;
      if (item.isCustom) return `${i + 1}. Custom photo poster – ${size} – ${rupees(price)} – I’ll send my photo here.`;
      const title = line?.title ?? item.title;
      return `${i + 1}. ${title}${line?.code ? ` (${line.code})` : ''} – ${size} – ${rupees(price)}`;
    });
  const offers = totals?.discount > 0 ? totals.appliedOffers.map((o) => (o.times > 1 ? `${o.label} × ${o.times}` : o.label)).join(' + ') : null;
  return [
    'Hi The Poster Amigo, I want to order:',
    ...lines,
    ...(offers ? [`Offer: ${offers} – −${rupees(totals.discount)}`] : []),
    ...(totals ? [`Total: ${rupees(totals.total)}`] : []),
    ...(name ? [`Name: ${name}`] : []),
  ].join('\n');
}

/**
 * Copy text while the tap is still "fresh". The old copy command runs at once, before Instagram opens in a new tab
 * and this page loses focus. The newer clipboard API is the back-up. Returns true when it worked.
 */
export async function copyText(text) {
  let done = false;
  try {
    const box = document.createElement('textarea');
    box.value = text;
    box.setAttribute('readonly', '');
    box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.appendChild(box);
    box.select();
    box.setSelectionRange(0, text.length); // iPhone
    done = document.execCommand('copy');
    box.remove();
  } catch {
    done = false;
  }
  if (done) return true;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

import { inches, SIZES } from '../config/mockup';
import { plural, rupees } from './format';
import { polaroidSize } from './polaroid';
import { priceFrom, shopSizes } from './sizes';

const days = (low, high) => {
  if (high === null || high === undefined) return null;
  return low && low !== high ? `${low} to ${high} working days` : plural(high, 'working day');
};
const offers = (settings, kind) => settings.offers.filter((o) => o.kind === kind).map((o) => o.label).join(', ') || null;

/**
 * The values an answer or a page can show: write {{minimum order}} and so on. They come from Admin > Settings.
 * null means "not set": a question that uses it is hidden, and a page shows the words in FALLBACK.
 */
export const TOKENS = {
  'minimum order': (s) => (s.minOrder ? rupees(s.minOrder) : null),
  sizes: (s) => shopSizes(s).map((size) => (size === '13x19' ? `${inches(size)} (${SIZES[size].cm})` : `${SIZES[size].long || SIZES[size].name} (${SIZES[size].cm}, ${inches(size)})`)).join(', '),
  'size names': (s) => shopSizes(s).map((size) => (size === '13x19' ? inches(size) : SIZES[size].name)).join(', ').replace(/, ([^,]+)$/, ' and $1'),
  'size prices': (s) => shopSizes(s).map((size) => `${SIZES[size].name} ${rupees(s.prices[size])}`).join(', '),
  'price from': (s) => rupees(priceFrom(s.prices, s)),
  'pocket size': (s) => (s.pocket?.active === false ? null : `${inches('pocket')} (${SIZES.pocket.cm})`),
  'pocket price': (s) => (s.pocket?.active === false || !s.prices.pocket ? null : rupees(s.prices.pocket)),
  'pocket offers': (s) => (s.pocket?.active === false ? null : s.pocket?.inCombo ? `Yes. Pocket posters count as single posters for ${offers(s, 'single') || 'the combo offers'}.` : `No. Pocket posters cost ${rupees(s.prices.pocket)} each and are not part of the combo offers. They do count towards the minimum order.`),
  'wall discount': (s) => (s.wallCollectionDiscount ? `${s.wallCollectionDiscount}%` : null),
  'custom split price': (s) => rupees(s.prices.customSplit),
  paper: (s) => s.paper || null,
  offers: (s) => offers(s, 'single'),
  'split offers': (s) => offers(s, 'split'),
  'dispatch time': (s) => days(s.delivery?.dispatchMin, s.delivery?.dispatchMax),
  'delivery time': (s) => days(s.delivery?.travelMin, s.delivery?.travelMax),
  'custom extra time': (s) => (s.delivery?.customExtra ? plural(s.delivery.customExtra, 'working day') : null),
  'polaroid count': (s) => String(s.polaroids?.packSize ?? ''),
  'polaroid price': (s) => rupees(s.polaroids?.price),
  'polaroid size': (s) => (s.polaroids ? `${polaroidSize(s.polaroids)} (${(s.polaroids.widthIn * 2.54).toFixed(1)} × ${(s.polaroids.heightIn * 2.54).toFixed(1)} cm)` : null),
  'caption length': (s) => (s.polaroids?.captions ? String(s.polaroids.captionMax) : null),
  'unordered photo days': (s) => plural(s.keepPhotos?.unordered, 'day'),
  'delivered photo days': (s) => plural(s.keepPhotos?.finished, 'day'),
  'reply time': (s) => s.replyTime || null,
  'creator reply time': (s) => plural(s.collab?.replyDays, 'working day'),
};
const FALLBACK = { 'minimum order': 'shown in your cart', 'dispatch time': 'a few working days', 'delivery time': 'a few working days', 'custom extra time': 'a little', 'reply time': 'On most days' };
const TOKEN = /\{\{\s*([^{}]+?)\s*\}\}/g;

/** The text with live values. Never shows {{...}} to a customer. */
export const fillIn = (text, settings) => text.replace(TOKEN, (_, name) => TOKENS[name]?.(settings) ?? FALLBACK[name] ?? '');

/** The values in a text that are not set yet. */
export const missingIn = (text, settings) => [...text.matchAll(TOKEN)].map((m) => m[1]).filter((name) => !TOKENS[name] || TOKENS[name](settings) === null);

/** Questions with live values. One that needs a value that is not set is left out. */
export const readyQuestions = (questions, settings) =>
  questions
    .filter((q) => !missingIn(q.question + q.answer, settings).length)
    .map((q) => ({ ...q, question: fillIn(q.question, settings), answer: fillIn(q.answer, settings) }));

/** "See [size guide](/faq#size-guide)" without the link marks, for search engines and searching. */
export const plainText = (answer) => answer.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

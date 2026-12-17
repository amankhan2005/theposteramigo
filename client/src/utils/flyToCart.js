import { stillMotion } from './motion';

/**
 * Send a small copy of a poster to the cart icon.
 * from is the pressed button. Its nearest [data-poster] parent holds the picture: an <img>, or an <svg> for a customer's own photo. Always resolves, so the cart opens either way.
 */
export async function flyToCart(from) {
  if (!from) return;
  const poster = from?.closest('[data-poster]') || document.querySelector('main [data-poster]'); // the bar on phones is outside the page
  const image = [...(poster?.querySelectorAll('[data-poster-image] img:not([data-scene]), [data-poster-image] [data-picture]') || [])]
    .find((i) => (i.currentSrc || i.matches('svg')) && i.getBoundingClientRect().width > 40);
  const cart = [...document.querySelectorAll('[data-cart-icon]')].find((el) => el.offsetWidth);
  if (!image || !cart || stillMotion()) return;
  const a = image.getBoundingClientRect();
  const b = cart.getBoundingClientRect();
  const width = Math.min(96, a.width);
  const height = width * (a.height / a.width || 1.414);
  const copy = image.cloneNode(true);
  copy.removeAttribute('srcset');
  if (image.currentSrc) copy.src = image.currentSrc;
  copy.setAttribute('aria-hidden', 'true');
  copy.setAttribute('class', 'pointer-events-none fixed left-0 top-0 z-[60] rounded-sm object-cover shadow-paper');
  copy.style.cssText = `width:${width}px;height:${height}px`;
  document.body.append(copy);
  // Start from the part of the poster that is on screen
  const startY = Math.min(Math.max(a.top + a.height / 2, 80), window.innerHeight - 80) - height / 2;
  const start = { x: a.left + (a.width - width) / 2, y: startY };
  const end = { x: b.left + (b.width - width) / 2, y: b.top + (b.height - height) / 2 };
  const at = ({ x, y }, scale) => `translate(${x}px, ${y}px) scale(${scale})`;
  const top = { x: start.x + (end.x - start.x) * 0.55, y: Math.min(start.y, end.y) + Math.abs(start.y - end.y) * 0.25 };
  await copy
    .animate([{ transform: at(start, 1), opacity: 1 }, { transform: at(top, 0.7), opacity: 1, offset: 0.55 }, { transform: at(end, 0.15), opacity: 0.4 }], { duration: 480, easing: 'cubic-bezier(.4,0,.3,1)' })
    .finished.catch(() => {});
  copy.remove();
}

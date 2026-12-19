
/** Where customers send their order while website checkout is switched off. */
export const INSTAGRAM_DM = 'https://ig.me/m/theposteramigo';
export const INSTAGRAM_HANDLE = '@theposteramigo';
export const ORDERS_NOTE = 'We’re taking orders on Instagram right now. Add posters to your cart, send your order request and we confirm it in your DM.';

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

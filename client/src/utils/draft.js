/** The address typed at checkout, kept until the tab is closed. Never anything about the payment. */
const KEY = 'tpa_checkout';

export function readDraft() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY));
    return saved && typeof saved === 'object' ? Object.fromEntries(Object.entries(saved).filter(([, v]) => typeof v === 'string')) : {};
  } catch {
    return {};
  }
}

export function saveDraft(address) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(address));
  } catch {
    // Storage can be blocked in private mode. Checkout works without it.
  }
}

export const clearDraft = () => {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was saved
  }
};

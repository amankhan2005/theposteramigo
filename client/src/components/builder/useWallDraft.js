import { useSyncExternalStore } from 'react';
import { uploadImage } from '../../api/client';
import { checkImageFile, openPhoto, withoutHeic } from '../../utils/files';
import { START_VIEW } from '../../utils/crop';

/**
 * The wall being built, kept outside React so the home page and /build-your-wall show the same one, and saved in the
 * browser so it survives a refresh. Each wall keeps its own spots, so going back to a layout finds it as it was.
 *   wallKey: the chosen wall, "layout:<id>" or "mockup:<id>"
 *   drafts:  { [wallKey]: { [spot number]: fill } }
 *   fill:    { type: "poster", product } or { type: "photo", photo: { url, public_id, width, height }, view }
 * Photos go up to the server as soon as they are chosen; until then they only live in this tab.
 */
const KEY = 'tpa_wall_draft';
const UNDO_STEPS = 20;

const load = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved.drafts === 'object') return { wallKey: saved.wallKey || null, drafts: saved.drafts, agreed: Boolean(saved.agreed), editing: saved.editing || null };
  } catch { /* nothing saved, or blocked */ }
  return { wallKey: null, drafts: {}, agreed: false, editing: null };
};

let state = { ...load(), history: [], selected: null, uploads: {} };
const listeners = new Set();
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Photos that are still on their way up are not saved: after a refresh their picture is gone. */
function persist() {
  const keep = (fills) => Object.fromEntries(Object.entries(fills)
    .filter(([, f]) => f.type === 'poster' || f.photo?.public_id)
    .map(([n, f]) => [n, f.type === 'photo' ? { ...f, photo: { ...f.photo, url: f.photo.serverUrl || f.photo.url } } : f]));
  try {
    localStorage.setItem(KEY, JSON.stringify({ wallKey: state.wallKey, agreed: state.agreed, editing: state.editing, drafts: Object.fromEntries(Object.entries(state.drafts).map(([k, f]) => [k, keep(f)])) }));
  } catch { /* private mode: it still works for this visit */ }
}

const set = (changes, { save = true } = {}) => {
  state = { ...state, ...changes };
  if (save) persist();
  listeners.forEach((l) => l());
};

const fillsOf = (key = state.wallKey) => state.drafts[key] || {};
/** Change the spots of the chosen wall, keeping the old ones for Undo. */
function change(next) {
  const key = state.wallKey;
  if (!key) return;
  const history = [...state.history, { key, fills: fillsOf(key) }].slice(-UNDO_STEPS);
  set({ drafts: { ...state.drafts, [key]: next }, history });
}

export const draftActions = {
  chooseWall: (wallKey) => set({ wallKey, selected: null, history: [] }),
  select: (n) => set({ selected: n }, { save: false }),
  fill: (n, fill) => change({ ...fillsOf(), [n]: fill }),
  /** Several spots at once, as one step for Undo. */
  fillMany: (fills) => change({ ...fillsOf(), ...fills }),
  replaceAll: (fills) => change(fills),
  remove: (n) => {
    const next = { ...fillsOf() };
    delete next[n];
    change(next);
  },
  swap: (a, b) => {
    const fills = fillsOf();
    const next = { ...fills };
    if (fills[b]) next[a] = fills[b];
    else delete next[a];
    if (fills[a]) next[b] = fills[a];
    else delete next[b];
    change(next);
  },
  clear: () => change({}),
  undo: () => {
    const last = state.history.at(-1);
    if (!last) return;
    set({ drafts: { ...state.drafts, [last.key]: last.fills }, history: state.history.slice(0, -1), wallKey: last.key });
  },
  /** Move or zoom a photo in its spot. Not a step for Undo: it happens many times a second while dragging. */
  setView: (n, view) => {
    const fills = fillsOf();
    if (fills[n]?.type !== 'photo') return;
    set({ drafts: { ...state.drafts, [state.wallKey]: { ...fills, [n]: { ...fills[n], view } } } });
  },
  setAgreed: (agreed) => set({ agreed }),
  setEditing: (editing) => set({ editing }),
  /** Start a wall again from a cart line: its layout and every spot, for "Edit wall". */
  load: (wallKey, fills, editing) => set({ wallKey, drafts: { ...state.drafts, [wallKey]: fills }, editing, selected: null, history: [] }),

  /**
   * A photo from the customer's device: it shows in the spot at once, and goes up to the server in the background.
   * Resolves with an error message, or null.
   */
  async addPhoto(n, picked) {
    const wallKey = state.wallKey;
    let file;
    try {
      file = await withoutHeic(picked);
    } catch (err) {
      return err.message;
    }
    const wrong = checkImageFile(file);
    if (wrong) return wrong;
    let opened;
    try {
      opened = await openPhoto(file);
    } catch (err) {
      return err.message;
    }
    const id = `${Date.now()}-${n}`;
    const photo = { url: opened.url, width: opened.width, height: opened.height, public_id: null, id };
    draftActions.fill(n, { type: 'photo', photo, view: START_VIEW });
    set({ uploads: { ...state.uploads, [id]: 0 } }, { save: false });
    try {
      const done = await uploadImage('/upload/custom', file, { onProgress: (p) => set({ uploads: { ...state.uploads, [id]: p } }, { save: false }) });
      // The spot may have changed meanwhile: only the same photo gets its server copy
      const drafts = { ...state.drafts };
      for (const [key, fills] of Object.entries(drafts)) {
        for (const [spot, fill] of Object.entries(fills)) {
          if (fill.photo?.id === id) drafts[key] = { ...drafts[key], [spot]: { ...fill, photo: { ...fill.photo, public_id: done.public_id, serverUrl: done.url } } };
        }
      }
      const uploads = { ...state.uploads };
      delete uploads[id];
      set({ drafts, uploads });
      return null;
    } catch (err) {
      const uploads = { ...state.uploads };
      delete uploads[id];
      set({ uploads }, { save: false });
      if (state.wallKey === wallKey && fillsOf()[n]?.photo?.id === id) draftActions.remove(n);
      return err.message || 'The photo could not be uploaded. Try again.';
    }
  },
};

export function useWallDraft() {
  const s = useSyncExternalStore(subscribe, () => state);
  return { ...s, fills: s.wallKey ? s.drafts[s.wallKey] || {} : {}, canUndo: s.history.length > 0, uploading: Object.keys(s.uploads).length > 0, ...draftActions };
}

/** The picture of a spot: a poster, or the photo (from this device while it uploads, then from the server). */
export const fillSrc = (fill) => (fill.type === 'poster' ? fill.product.image : fill.photo.url);

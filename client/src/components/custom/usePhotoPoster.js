import { useSyncExternalStore } from 'react';
import toast from 'react-hot-toast';
import { uploadImage } from '../../api/client';
import { DEFAULT_SIZE } from '../../config/mockup';
import { useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import { cropOf, isLandscape, printQuality, START_VIEW, tidy } from '../../utils/crop';
import { checkImageFile, openPhoto } from '../../utils/files';

/**
 * The customer's photo and everything they chose for it. It lives outside React, so the home page
 * and the Custom Print page show the same photo, crop and size, and nothing is lost between them.
 */
const EMPTY = { photo: null, view: START_VIEW, size: DEFAULT_SIZE, qty: 1, agreed: false, problem: null, progress: null, opening: false };
let state = EMPTY;
const listeners = new Set();
const set = (changes) => {
  state = { ...state, ...changes };
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

let problems = 0; // a new number shakes the message again
const complain = (where, text) => set({ problem: { where, text, id: ++problems } });

async function choose(file) {
  if (!file || state.opening) return;
  const wrong = checkImageFile(file);
  if (wrong) return complain('photo', wrong);
  set({ opening: true, problem: null });
  try {
    const opened = await openPhoto(file);
    if (state.photo) URL.revokeObjectURL(state.photo.url);
    set({ photo: { ...opened, file, name: file.name, uploaded: null }, view: START_VIEW, agreed: false, problem: null });
  } catch (err) {
    complain('photo', err.message);
  } finally {
    set({ opening: false });
  }
}

const move = (changes) => set({ view: tidy(state.photo, { ...state.view, ...changes }, state.size) });
const actions = {
  choose,
  move,
  zoomBy: (factor) => move({ zoom: state.view.zoom * factor }),
  rotate: () => move({ rotate: (state.view.rotate + 90) % 360, cx: 0.5, cy: 0.5 }),
  reset: () => set({ view: START_VIEW }),
  setSize: (size) => set({ size, ...(state.photo && { view: tidy(state.photo, state.view, size) }) }),
  setQty: (qty) => set({ qty }),
  setAgreed: (agreed) => set({ agreed, problem: null }),
};

/** The original goes up once, when the customer adds it to the cart, and not while they are only trying things out. */
async function upload() {
  const { photo } = state;
  if (photo.uploaded) return photo.uploaded;
  set({ progress: 0 });
  const result = await uploadImage('/upload/custom', photo.file, { onProgress: (progress) => set({ progress }) });
  if (state.photo === photo) set({ photo: { ...photo, uploaded: result } });
  return result;
}

export function usePhotoPoster() {
  const s = useSyncExternalStore(subscribe, () => state);
  const { add } = useCart();
  const { settings } = useStore();
  const { photo, view, size, qty } = s;
  const unit = size === 'split' ? settings.prices.customSplit : settings.prices[size];

  /** Resolves to true once the poster is in the cart. */
  const addToCart = async (button, { open = true } = {}) => {
    if (state.progress !== null) return false;
    if (!photo) return complain('photo', 'Choose a photo first') || false;
    if (!s.agreed) return complain('rights', 'Please tick this box to go on') || false;
    const crop = cropOf(photo, view, size);
    set({ problem: null });
    try {
      const { url, public_id } = await upload();
      add({ isCustom: true, title: size === 'split' ? 'Custom split poster' : 'Custom poster', size, qty, crop, price: unit, image: url, customImage: { public_id } }, { open, from: open ? button : undefined });
      set({ qty: 1 });
      return true;
    } catch (err) {
      complain('upload', err.message);
      toast.error(err.message);
      return false;
    } finally {
      set({ progress: null });
    }
  };

  return {
    ...s, ...actions, addToCart,
    busy: s.progress !== null,
    price: unit === undefined ? undefined : unit * qty,
    crop: photo && cropOf(photo, view, size),
    landscape: photo ? isLandscape(photo, view, size) : false,
    quality: photo && printQuality(photo, view, size),
  };
}

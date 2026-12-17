import { useSyncExternalStore } from 'react';
import toast from 'react-hot-toast';
import { uploadImage } from '../../api/client';
import { START_VIEW, tidyTo } from '../../utils/crop';
import { checkImageFile, isHeic, openPhoto, withoutHeic } from '../../utils/files';
import { spreadCopies } from '../../utils/polaroid';

/**
 * The customer's polaroid packs. They live outside React, so nothing is lost between pages, and everything that is
 * uploaded is also saved in this browser, so a refresh brings it back.
 *
 * A pack is { id, inCart, photos }, and a photo is printed `copies` times. Every photo is uploaded once, as soon as it is chosen.
 */
const KEY = 'tpa_polaroids';
const MAX_PHOTOS = 200; // in all packs together
const AT_ONCE = 3;
const DAY = 24 * 3600 * 1000;

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const newPack = () => ({ id: newId(), inCart: false, photos: [] });
export const countOf = (pack) => pack.photos.reduce((n, p) => n + p.copies, 0);

// From Admin > Settings. The page sets them before anything is drawn.
let rules = { packSize: 40, ratio: 1, keepDays: 7 };
const files = new Map(); // photo id -> the file, until it is uploaded
const stops = new Map(); // photo id -> stops its upload

/** What is worth keeping: a photo that reached the server. */
export const toSave = ({ id, name, public_id, remote, width, height, view, filter, caption, copies, at }) => ({ id, name, public_id, remote, width, height, view, filter, caption, copies, at });
const fromSaved = (p) => ({ ...p, url: p.remote, status: 'ready', progress: 100 });

function load() {
  const empty = { packs: [newPack()], notice: null, skipped: [], agreed: false, problem: null };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!Array.isArray(saved?.packs)) return { ...empty, active: empty.packs[0].id };
    let old = 0;
    const packs = saved.packs
      .map((pack) => ({ ...pack, photos: pack.photos.filter((p) => p.public_id && p.width && (Date.now() - p.at < rules.keepDays * DAY || (old++, false))).map(fromSaved) }))
      .filter((pack) => pack.photos.length);
    const notice = [
      saved.waiting > 0 && `${saved.waiting === 1 ? 'One photo was' : `${saved.waiting} photos were`} still uploading when you left. Please add ${saved.waiting === 1 ? 'it' : 'them'} again.`,
      old > 0 && `${old === 1 ? 'One photo is' : `${old} photos are`} gone: we keep photos for ${rules.keepDays} days before you order. Please add ${old === 1 ? 'it' : 'them'} again.`,
    ].filter(Boolean).join(' ') || null;
    const all = packs.length ? packs : empty.packs;
    return { ...empty, packs: all, notice, active: all.some((p) => p.id === saved.active) ? saved.active : all[0].id };
  } catch {
    return { ...empty, active: empty.packs[0].id };
  }
}

let state = load();
const listeners = new Set();
let timer;
function save() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const photos = state.packs.flatMap((p) => p.photos);
    try {
      if (!photos.length) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify({ active: state.active, waiting: photos.filter((p) => !p.public_id).length, packs: state.packs.map((p) => ({ ...p, photos: p.photos.filter((x) => x.public_id).map(toSave) })) }));
    } catch {
      // Storage can be full or blocked in private mode. The packs still work for this visit.
    }
  }, 250);
}
const set = (changes) => {
  state = { ...state, ...changes };
  listeners.forEach((l) => l());
  save();
};

const activePack = () => state.packs.find((p) => p.id === state.active) || state.packs[0];
const find = (id) => state.packs.flatMap((p) => p.photos).find((p) => p.id === id);
const changePack = (id, change) => set({ packs: state.packs.map((p) => (p.id === id ? change(p) : p)) });
const changePhoto = (id, changes) => set({
  packs: state.packs.map((p) => (p.photos.some((x) => x.id === id) ? { ...p, photos: p.photos.map((x) => (x.id === id ? { ...x, ...(typeof changes === 'function' ? changes(x) : changes) } : x)) } : p)),
});

// ---------- Uploading, a few photos at a time
const queue = [];
let running = 0;
function next() {
  while (running < AT_ONCE && queue.length) {
    const id = queue.shift();
    running++;
    prepare(id).finally(() => { running--; next(); });
  }
}
async function prepare(id) {
  const stop = new AbortController();
  stops.set(id, stop);
  try {
    let photo = find(id);
    if (!photo) return;
    if (!photo.url) {
      const file = await withoutHeic(files.get(id));
      const problem = checkImageFile(file);
      if (problem) throw new Error(problem);
      const opened = await openPhoto(file, 900);
      photo = find(id);
      if (!photo) return URL.revokeObjectURL(opened.url);
      files.set(id, file);
      changePhoto(id, (p) => ({ ...opened, view: p.view, status: 'uploading' }));
    }
    const { url, public_id } = await uploadImage('/upload/polaroid', files.get(id), { signal: stop.signal, onProgress: (progress) => changePhoto(id, { progress }) });
    files.delete(id);
    changePhoto(id, { public_id, remote: url, at: Date.now(), status: 'ready', progress: 100 });
  } catch (err) {
    if (!stop.signal.aborted) changePhoto(id, (p) => ({ status: 'failed', error: err.message, unreadable: !p.url }));
  } finally {
    stops.delete(id);
  }
}
const start = (id) => { queue.push(id); next(); };

const HEIC_LIMIT = 25 * 1024 * 1024; // they get smaller on the way
const problemOf = (file) => (isHeic(file) ? (file.size > HEIC_LIMIT ? 'over 25 MB' : null) : checkImageFile(file) && (file.type.startsWith('image/') && file.size > 10 * 1024 * 1024 ? 'over 10 MB' : 'not a JPG, PNG, WebP or HEIC photo'));

const blank = (name) => ({ id: newId(), name, url: null, width: 0, height: 0, public_id: null, remote: null, view: START_VIEW, filter: 'original', caption: '', copies: 1, status: 'opening', progress: 0 });

/** Takes copies away, the most repeated photo first, until a pack is not too full. */
function trim(pack) {
  for (let extra = countOf(pack) - rules.packSize; extra > 0; extra--) {
    const most = Math.max(...pack.photos.map((p) => p.copies));
    if (most === 1) return;
    const at = pack.photos.findLastIndex((p) => p.copies === most);
    pack.photos[at] = { ...pack.photos[at], copies: most - 1 };
  }
}

/**
 * Adds photos to the open pack, where a new photo is worth more than a repeat.
 * What does not fit goes to the next pack with room, or starts a new one.
 */
function add(list) {
  const skipped = [];
  const good = [];
  let room = MAX_PHOTOS - state.packs.reduce((n, p) => n + p.photos.length, 0);
  for (const file of list) {
    const problem = problemOf(file) || (room <= 0 ? `you can add up to ${MAX_PHOTOS} photos at a time` : null);
    if (problem) skipped.push({ name: file.name, problem });
    else { good.push(file); room--; }
  }
  const packs = state.packs.map((p) => ({ ...p, photos: [...p.photos] }));
  const order = [packs.find((p) => p.id === state.active), ...packs.filter((p) => p.id !== state.active)];
  const added = [];
  for (const file of good) {
    let pack = order[0].photos.length < rules.packSize ? order[0] : order.slice(1).find((p) => countOf(p) < rules.packSize);
    if (!pack) {
      pack = newPack();
      packs.push(pack);
      order.push(pack);
    }
    const photo = blank(file.name);
    files.set(photo.id, file);
    pack.photos.push(photo);
    added.push(photo.id);
  }
  trim(order[0]);
  const started = packs.length - state.packs.length;
  set({ packs, skipped, notice: null, problem: null });
  if (started > 0) toast(`${started === 1 ? `Pack ${packs.length}` : `Packs ${packs.length - started + 1} to ${packs.length}`} started: a pack holds ${rules.packSize} photos.`);
  added.forEach(start);
}

function forget(photo) {
  stops.get(photo.id)?.abort();
  files.delete(photo.id);
  if (photo.url?.startsWith('blob:')) URL.revokeObjectURL(photo.url);
}

function remove(id) {
  const photo = find(id);
  if (!photo) return;
  const packs = state.packs.map((p) => ({ ...p, photos: p.photos.filter((x) => x.id !== id) })).filter((p) => p.photos.length || p.inCart || p.id === state.active);
  forget(photo);
  set({ packs: packs.length ? packs : [newPack()] });
}

function replace(id, file) {
  const problem = problemOf(file);
  if (problem) return set({ skipped: [{ name: file.name, problem }] });
  forget(find(id));
  files.set(id, file);
  changePhoto(id, { ...blank(file.name), id, filter: find(id).filter, caption: find(id).caption, copies: find(id).copies });
  return start(id);
}

/** Takes a pack off the page: it is in the cart now, or the customer does not want it. */
function close(packId) {
  state.packs.find((p) => p.id === packId)?.photos.forEach(forget);
  const packs = state.packs.filter((p) => p.id !== packId);
  if (!packs.length) packs.push(newPack());
  set({ packs, active: packs[0].id, agreed: false, problem: null });
}

const actions = {
  add, remove, replace, close,
  open: (active) => set({ active, problem: null, packs: state.packs.filter((p) => p.photos.length || p.id === active) }),
  retry: (id) => {
    if (!files.has(id)) return remove(id);
    changePhoto(id, { status: 'uploading', progress: 0, error: null });
    return start(id);
  },
  /** "Add another pack": opens an empty one, or the one that is still empty. */
  startNew: () => {
    const empty = state.packs.find((p) => !p.photos.length) || newPack();
    set({ packs: [...state.packs.filter((p) => p.id !== empty.id), empty], active: empty.id });
  },
  /** Opens a pack from the cart again. */
  edit: (item) => {
    if (state.packs.some((p) => p.id === item.packId)) return set({ active: item.packId });
    const pack = { id: item.packId, inCart: true, photos: item.photos.map(fromSaved) };
    return set({ packs: [...state.packs.filter((p) => p.photos.length), pack], active: pack.id });
  },
  moveView: (id, changes) => changePhoto(id, (p) => ({ view: tidyTo(p, { ...p.view, ...changes }, rules.ratio) })),
  setFilter: (id, filter) => changePhoto(id, { filter }),
  setCaption: (id, caption) => changePhoto(id, { caption }),
  setCopies: (id, copies) => {
    const pack = state.packs.find((p) => p.photos.some((x) => x.id === id));
    const photo = find(id);
    changePhoto(id, { copies: Math.max(1, Math.min(copies, photo.copies + rules.packSize - countOf(pack))) });
  },
  fill: () => changePack(activePack().id, (p) => { const copies = spreadCopies(p.photos.map((x) => x.copies), rules.packSize); return { ...p, photos: p.photos.map((x, i) => ({ ...x, copies: copies[i] })) }; }),
  noRepeats: () => changePack(activePack().id, (p) => ({ ...p, photos: p.photos.map((x) => ({ ...x, copies: 1 })) })),
  /** Puts a photo in the place of another one. */
  reorder: (id, overId) => changePack(activePack().id, (p) => {
    const from = p.photos.findIndex((x) => x.id === id);
    const to = p.photos.findIndex((x) => x.id === overId);
    if (from < 0 || to < 0 || from === to) return p;
    const photos = [...p.photos];
    photos.splice(to, 0, ...photos.splice(from, 1));
    return { ...p, photos };
  }),
  clearNotice: () => set({ notice: null, skipped: [] }),
  setAgreed: (agreed) => set({ agreed, problem: null }),
  /** where: "rights" or "photos". A new id shakes the message again. */
  complain: (where, text) => set({ problem: { where, text, id: (state.problem?.id || 0) + 1 } }),
};

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function usePacks(settings) {
  const s = useSyncExternalStore(subscribe, () => state);
  if (settings.polaroids) rules = { packSize: settings.polaroids.packSize, ratio: settings.polaroids.ratio, keepDays: settings.keepPhotos?.unordered ?? 7 };
  const pack = s.packs.find((p) => p.id === s.active) || s.packs[0];
  return { ...s, ...actions, pack, count: countOf(pack) };
}

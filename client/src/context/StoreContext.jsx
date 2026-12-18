import { createContext, useContext, useMemo } from 'react';
import { useFetch } from '../hooks/useFetch';

const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

// For the moment before the live settings arrive. Prices are never guessed.
const FALLBACK = {
  prices: {},
  offers: [],
  minOrder: null,
  announcementText: '',
  contactEmail: '',
  whatsappNumber: '',
  razorpayEnabled: false,
  replyTime: '',
  delivery: null,
  polaroids: null,
  collab: null,
  polaroidsEnabled: false,
  websiteOrdersEnabled: false,
};

export function StoreProvider({ children }) {
  const settings = useFetch('/settings');
  const shelves = useFetch('/collections');
  const value = useMemo(() => {
    const collections = shelves.data?.collections || []; // only the ones with posters in them
    const categories = collections.flatMap((c) => c.categories.map((x) => ({ ...x, collection: c })));
    return {
      settings: settings.data || FALLBACK,
      settingsReady: Boolean(settings.data),
      collections,
      categories,
      moved: shelves.data?.moved || {}, // old links and where they lead now
      shopReady: Boolean(shelves.data),
      hasSplits: categories.some((c) => c.counts.split > 0), // split poster links appear once there is one to buy
      offline: Boolean(settings.error && shelves.error),
      reloadSettings: settings.reload,
      reloadCollections: shelves.reload,
    };
  }, [settings.data, settings.error, settings.reload, shelves.data, shelves.error, shelves.reload]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

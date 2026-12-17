import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import { carMoves, collections, UNCATEGORISED } from '../seed/structure.js';

const featured = (homeOrder) => ({ featuredOnHome: homeOrder !== undefined, homeOrder: homeOrder ?? 0 });

/** Makes the starting collections and categories in a shop that has none. Later changes in the admin are left alone. */
export async function ensureStructure() {
  if (!(await Category.exists({ slug: UNCATEGORISED.slug }))) await Category.create({ ...UNCATEGORISED, sortOrder: 999 });
  if (await Collection.exists({})) return false;
  for (const [navOrder, c] of collections.entries()) {
    const made = await Collection.create({ name: c.name, slug: c.slug, description: c.description, navOrder, spotlight: Boolean(c.spotlight), ...featured(c.homeOrder) });
    for (const [sortOrder, x] of c.categories.entries()) {
      const category = (await Category.findOne({ slug: { $in: [x.slug, x.was].filter(Boolean) } })) || new Category();
      category.set({ name: x.name, slug: x.slug, collectionId: made._id, sortOrder, ...featured(x.homeOrder) });
      if (x.was) category.formerSlugs = [x.was];
      await category.save();
    }
  }
  return true;
}

/** The category of a poster from the first import. Its folder was called "Cars", "Retro", "DC" and so on. */
export function categoryOf(folder, posterSlug) {
  if (folder === 'Cars') return Object.keys(carMoves).find((slug) => carMoves[slug].includes(posterSlug)) || 'street-cars';
  return { DC: 'dc', Marvel: 'marvel', Anime: 'anime', Retro: 'vintage-retro' }[folder];
}

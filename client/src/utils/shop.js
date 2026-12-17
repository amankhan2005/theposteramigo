export const VIBES = [['dark', 'Dark'], ['colourful', 'Colourful'], ['minimal', 'Minimal'], ['pastel', 'Pastel'], ['black-white', 'Black & White']];

/** A collection with one category of the same name, such as Anime, does not need that category shown separately. */
export const innerCategories = (collection) => (collection.categories.length > 1 ? collection.categories : []);

/** Where a category link goes: its own page, or the collection when it is the only category in it. */
export const categoryPath = (category, collection) => (collection.categories.length > 1 ? `/category/${category.slug}` : `/collections/${collection.slug}`);

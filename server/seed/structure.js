// The starting collections and the categories inside them, in display order.
// Used for a new shop and for the one-off upgrade. After that, change them in Admin > Collections and Admin > Categories.
//   was: the slug this category or collection had before, so old links still work
export const collections = [
  {
    name: 'Superheroes', slug: 'superheroes', description: 'Capes, masks and the fights in between.',
    categories: [{ name: 'DC', slug: 'dc', homeOrder: 0 }, { name: 'Marvel', slug: 'marvel', homeOrder: 1 }],
  },
  {
    name: 'Cars', slug: 'cars', description: 'Supercars, street builds and the ones you grew up with.', homeOrder: 2,
    categories: [
      { name: 'Supercars', slug: 'supercars' },
      { name: 'Muscle Cars', slug: 'muscle-cars' },
      { name: 'JDM', slug: 'jdm' },
      { name: 'Street Cars', slug: 'street-cars' },
    ],
  },
  { name: 'Anime', slug: 'anime', description: 'From Neo-Tokyo to Tokyo-3.', homeOrder: 3, categories: [{ name: 'Anime', slug: 'anime' }] },
  {
    name: 'Aesthetic', slug: 'aesthetic', description: 'Soft, dreamy posters for your room.', homeOrder: 4, spotlight: true,
    categories: [
      { name: 'Vogue & Fashion', slug: 'vogue-fashion' },
      { name: 'Self-love Quotes', slug: 'self-love-quotes' },
      { name: 'Pinterest Aesthetic', slug: 'pinterest-aesthetic' },
      { name: 'It Girls', slug: 'it-girls' },
      { name: 'Love & Couple', slug: 'love-couple' },
      { name: 'Vintage & Retro', slug: 'vintage-retro', was: 'retro' },
    ],
  },
  {
    name: 'Movies & Series', slug: 'movies-series', description: 'The scenes you quote and the shows you rewatch.',
    categories: [
      { name: 'Hollywood', slug: 'hollywood' },
      { name: 'Bollywood', slug: 'bollywood' },
      { name: 'South Cinema', slug: 'south-cinema' },
      { name: 'Series', slug: 'series' },
    ],
  },
  {
    name: 'Music', slug: 'music', description: 'The albums and artists on repeat.',
    categories: [{ name: 'Pop', slug: 'pop' }, { name: 'Hip-hop & Rap', slug: 'hip-hop-rap' }, { name: 'R&B & Soul', slug: 'rnb-soul' }],
  },
  {
    name: 'Quotes & Motivation', slug: 'quotes-motivation', description: 'Something to read while you get up.',
    categories: [{ name: 'Funny', slug: 'funny' }, { name: 'Motivation', slug: 'motivation' }],
  },
];

/** Posters land here when it is not clear what they are. It is never shown in the shop, and nothing in it can be published. */
export const UNCATEGORISED = { name: 'Uncategorised', slug: 'uncategorised' };

/** Where the first imported posters moved to when "Cars" was split up. By the poster's slug. */
export const carMoves = {
  supercars: ['ferrari-f40', 'ferrari-sf90-panels', 'ferrari-in-the-mist', 'ferrari-red-type'],
  'muscle-cars': ['dodge-challenger-srt', 'challenger-red-smoke', 'hellcat-close-up', 'challenger-hellcat', 'dodge-in-smoke'],
  jdm: ['honda-city-classic', 'honda-city-vtec', 'honda-city-noise', 'honda-city-red', 'nissan-z'],
  'street-cars': ['bmw-e30-red', 'bmw-m4-purple', 'art-car-gold', 'cars-tokyo-race'],
};

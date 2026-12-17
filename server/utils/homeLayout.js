/** Every section the home page can show, in the starting order. Admin > Home layout changes the order and hides them. */
export const HOME_SECTIONS = [
  ['hero', 'Banner'],
  ['newPosters', 'New posters'],
  ['polaroids', 'Custom polaroids'],
  ['spotlight', 'Gallery wall (Aesthetic)'],
  ['featured', 'Featured rows (DC, Marvel, Cars)'],
  ['collections', 'Shop by collection'],
  ['customPhoto', 'Your photo, as a poster'],
  ['bestSellers', 'Best sellers'],
  ['buildWall', 'Build your wall'],
  ['offers', 'Offers'],
  ['reviews', 'Reviews', true, 'Appears once you have approved a review'],
  ['faq', 'Questions'],
  ['collab', 'Creator collab strip'],
  ['marquee', 'Moving strip of collection names', false],
  ['vibes', 'Shop by vibe', false],
  ['splits', '3-panel split posters', false, 'Appears once you sell a split poster'],
  ['howItWorks', 'How it works', false],
].map(([key, name, visible = true, note = '']) => ({ key, name, visible, note }));
export const SECTION_KEYS = HOME_SECTIONS.map((s) => s.key);

/** The saved order. Sections that were added to the site later go to the end, as they start. */
export function homeLayout(saved = []) {
  const byKey = new Map(HOME_SECTIONS.map((s) => [s.key, s]));
  const known = saved.filter((s) => byKey.has(s.key)).map((s) => ({ ...byKey.get(s.key), visible: s.visible }));
  const listed = new Set(known.map((s) => s.key));
  return [...known, ...HOME_SECTIONS.filter((s) => !listed.has(s.key))];
}

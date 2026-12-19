/** Every section the home page can show, in the starting order. Admin > Home layout changes the order and hides them. */
export const HOME_SECTIONS = [
  ['hero', 'Banner'],
  ['aestheticStrip', 'Moving strip of Aesthetic posters', true, 'Posters of the collection marked "Spotlight"'],
  ['newPosters', 'New posters'],
  ['splits', 'Split posters (3-panel sets)', true, 'Appears once you sell a split poster'],
  ['pocketPosters', 'Pocket posters', true, 'Only while Pocket is switched on in Settings'],
  ['buildWall', 'Build your wall', true, 'The whole wall builder'],
  ['reels', 'Fan walls (customer reels)', true, 'Appears once 3 reels are switched on'],
  ['collections', 'Shop by collection'],
  ['featured', 'Category rows', true, 'Choose and order them below'],
  ['customPhoto', 'Your photo, as a poster'],
  ['faq', 'Questions'],
  ['collab', 'Creator collab strip'],
  ['polaroids', 'Custom polaroids', false, 'Only while polaroids are switched on in Settings'],
  ['spotlight', 'Gallery wall (Aesthetic)', false],
  ['bestSellers', 'Best sellers', false],
  ['offers', 'Offers', false],
  ['reviews', 'Real customers: reviews and customer walls', false, 'Shows once at least 3 reviews are approved'],
  ['marquee', 'Moving strip of collection names', false],
  ['vibes', 'Shop by vibe', false],
  ['howItWorks', 'How it works', false],
].map(([key, name, visible = true, note = '']) => ({ key, name, visible, note }));
export const SECTION_KEYS = HOME_SECTIONS.map((s) => s.key);

/** The saved order. Sections that were added to the site later go to the end, as they start. */
export function homeLayout(saved = []) {
  if (!saved.length) return HOME_SECTIONS;
  const byKey = new Map(HOME_SECTIONS.map((s) => [s.key, s]));
  const known = saved.filter((s) => byKey.has(s.key)).map((s) => ({ ...byKey.get(s.key), visible: s.visible }));
  const listed = new Set(known.map((s) => s.key));
  return [...known, ...HOME_SECTIONS.filter((s) => !listed.has(s.key))];
}

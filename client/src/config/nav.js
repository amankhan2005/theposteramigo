/** The pages under "Customise" and "Help", in the header and the phone menu. */
export function customiseLinks(settings) {
  return [
    ['/custom', 'Your photo as a poster', 'Upload, crop, pick a size'],
    ['/build-your-wall', 'Build your wall', `Fill a whole wall, ${settings.wallCollectionDiscount ?? 20}% off`],
    ['/wall-collections', 'Wall collections', 'Ready-made walls to fill'],
    ...(settings.polaroidsEnabled ? [['/polaroids', 'Custom polaroids', 'Your photos, polaroid style']] : []),
  ];
}
export const HELP_LINKS = [['/track-order', 'Track your order'], ['/faq', 'FAQ'], ['/contact', 'Contact us'], ['/collab', 'Creator collab'], ['/about', 'About us']];

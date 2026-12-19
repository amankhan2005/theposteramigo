/**
 * Every colour on the site. tailwind.config.js turns these into classes (bg-brand, text-ink-soft …),
 * so change a colour here and it changes everywhere. Only index.html repeats one: its theme-color.
 *
 * Yellow is a fill with black text on it. Never white on yellow, and yellow text only on black.
 */
export const theme = {
  white: '#FFFFFF',
  paper: '#FFFCF2', // the page: warm off-white. Cards stay white
  surface: '#F6F1E2', // other sections, inputs, empty pictures
  ink: '#111111', // text, header text, dark sections, footer
  grey: '#6B6B6B', // quieter text on white
  mist: '#BDBDBD', // quieter text on black
  line: '#E8E2D0', // light borders
  yellow: '#FFD400',
  yellowHover: '#F0C400',
  yellowPressed: '#E0B600',
  photoWall: '#E9E8ED', // the wall in the hero photo, so the picture melts into the page
  error: '#D92D20', // form messages only
  success: '#12805C', // form messages only
};

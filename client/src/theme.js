/**
 * Every colour on the site. tailwind.config.js turns these into classes (bg-brand, text-ink-soft …),
 * so change a colour here and it changes everywhere. Only index.html repeats one: its theme-color.
 *
 * Yellow is a fill with black text on it. Never white on yellow, and yellow text only on black.
 */
export const theme = {
  white: '#FFFFFF',
  paper: '#FFFFFF', // the page: pure white
  surface: '#F7F7F7', // the odd light grey section, empty pictures
  ink: '#111111', // text, header text, dark sections, footer
  grey: '#6B6B6B', // quieter text on white
  mist: '#BDBDBD', // quieter text on black
  line: '#E6E6E6', // borders: 1px, light grey
  yellow: '#FFD400',
  yellowHover: '#F0C400',
  yellowPressed: '#E0B600',
  photoWall: '#EEEDEF', // shown behind the hero photo while it loads
  error: '#D92D20', // form messages only
  success: '#12805C', // form messages only
};

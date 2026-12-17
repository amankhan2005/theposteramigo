// What to import from the "posters" folder at the top of the project.
// Each line: [file, title, tags, options]
//   best:  show under Best Sellers
//   isNew: show first when sorted by newest
//   crop:  trim a border or shadow, as fractions [left, top, right, bottom]
const anime = [
  ['61cRwtDzuTL.jpg', 'Akira', 'akira bike neo tokyo movie', { best: true }],
  ['61FTjPCUivL._AC_UF894,1000_QL80_.jpg', 'Evangelion Third Child', 'evangelion shinji unit 01', { isNew: true }],
  ['61w2vMQ1i7L._AC_SL3840_.jpg', 'The End of Evangelion', 'evangelion rei movie', { isNew: true, crop: [0.03, 0.008, 0.012, 0.025] }],
  ['images (8).jpeg', 'Unit-01 Purple', 'evangelion shinji mecha', { best: true }],
  ['anime796-neon-genesis-evangelion-poster-2-756x1100.webp', 'Evangelion Unit-01', 'evangelion shinji rei'],
  ['13669_5_front.jpg', 'Evangelion Pilots', 'evangelion rei asuka shinji'],
  ['images (2).jpeg', 'Evangelion Red', 'evangelion rei asuka shinji', { crop: [0.035, 0, 0.035, 0] }],
  ['images (3).jpeg', 'Evangelion Summer Walk', 'evangelion school'],
  ['images (4).jpeg', 'Evangelion Dusk', 'evangelion kaworu rei asuka'],
  ['images (5).jpeg', 'Asuka Langley', 'evangelion asuka'],
  ['images (6).jpeg', 'Asuka Magazine Cover', 'evangelion asuka newtype'],
  ['images (7).jpeg', 'Akira Neo-Tokyo', 'akira bike neon'],
  ['images.jpeg', 'End of Evangelion Cast', 'evangelion shinji misato'],
];
const cars = [
  ['small-cars-poster-pack-of-54-4x6-inch-mini-posters-sports-car-original-imahzfavwgutgzjn.webp', 'Ferrari F40', 'ferrari red supercar', { best: true }],
  ['medium-dodge-challenger-srt-premium-wall-poster-draf40-draftt-original-imahhwszf4bwyk33.webp', 'Dodge Challenger SRT', 'dodge muscle', { best: true }],
  ['874732cad3f03efbeec1a800a0bb7ce9.jpg', 'Honda City Classic', 'honda sedan vintage', { isNew: true }],
  ['1e2200a78275393b5d52b4dddf6fe284-hi.jpg', 'Challenger Red Smoke', 'dodge muscle burnout', { isNew: true, crop: [0.012, 0.008, 0.012, 0.012] }],
  ['91Zq1GoIqyL.jpg', 'Cars Tokyo Race', 'lightning mcqueen kids movie'],
  ['IMG-8234.avif', 'Hellcat Close-Up', 'dodge srt muscle'],
  ['bmw-car-wall-poster-500x500.webp', 'BMW E30 Red', 'bmw m3 classic'],
  ['edb6eb66fd2d7b419c63740a2190a6b5.jpg', 'Ferrari SF90 Panels', 'ferrari supercar'],
  ['images (1).jpeg', 'Ferrari in the Mist', 'ferrari sf90 forest'],
  ['images (2).jpeg', 'Ferrari Red Type', 'ferrari sf90 typography'],
  ['images (3).jpeg', 'Challenger Hellcat', 'dodge muscle typography'],
  ['images (4).jpeg', 'Honda City VTEC', 'honda sedan'],
  ['images (5).jpeg', 'Honda City Noise', 'honda sedan night'],
  ['images (6).jpeg', 'Honda City Red', 'honda sedan modified'],
  ['images (7).jpeg', 'Art Car Gold', 'bmw livery yellow'],
  ['images (8).jpeg', 'BMW M4 Purple', 'bmw livery'],
  ['images.jpeg', 'Nissan Z', 'nissan jdm drift'],
  ['medium-dodge-car-poster-car-wall-posters-pack-of-1-car-poster-original-imahdzu6gskahhfv.webp', 'Dodge in Smoke', 'dodge muscle night'],
];
const dc = [
  ['172f5479852bce156f2d72169bf552be_41cc095feac0ded0eaff34b80a20dd43.avif', 'Batman Gotham Night', 'batman gotham comic', { best: true }],
  ['816qm0P9GZL._AC_UF1000,1000_QL80_.jpg', 'Wonder Woman Lasso', 'wonder woman comic', { isNew: true }],
  ['aabf731959138e14af08b5d611e87d3b42fc103c76eeb27ebb61a4b9e37bf8d9.jpg', 'Justice League Doom', 'batman superman', { isNew: true }],
  ['804ff957655115.59de42fc0ada2.jpg', 'Justice League United', 'batman wonder woman flash movie'],
  ['81o7zaih1mL.jpg', 'Batman v Superman', 'batman superman movie'],
  ['81xyIyf5jIL.jpg', 'Justice League Team', 'batman wonder woman flash aquaman movie'],
  ['91Y5U+cn+lL._AC_UF1000,1000_QL80_.jpg', 'Batman Red Sky', 'batman catwoman comic'],
  ['FP9171.1__82894__90106.jpg', 'DC Heroes Pop', 'superman flash joker comic'],
  ['d9sqeq9-2d62683b-acf7-4891-bf75-7f6543c16fdf.jpg', 'Justice League Part II', 'superman batman movie'],
  ['images (1).jpeg', 'The Flash', 'flash speed movie'],
  ['images (2).jpeg', 'Justice League Green', 'batman superman comic'],
  ['images (3).jpeg', 'Justice League of America', 'superman comic retro'],
  ['images.jpeg', 'Batman Day', 'batman villains yellow'],
  ['justice_league_poster_by_super_frame_dfcp9a9-fullview.jpg', 'Justice League Dawn', 'superman batman movie'],
];
const marvel = [
  ['810SlMj1+eL._AC_UF894,1000_QL80_.jpg', 'Black Panther Claws', 'black panther wakanda movie'],
  ['91IfP0TQjaL.jpg', 'Avengers Infinity War', 'avengers thanos iron man movie', { best: true }],
  ['black_panther_wakanda_forever_2022_poster_by_bakikayaa_dfeasvu-fullview.jpg', 'Wakanda Forever', 'black panther shuri movie', { best: true }],
  ['5ok1cxce5prf1.png', 'Loki Season 2', 'loki series', { isNew: true }],
  ['91cNwQh5G9L._AC_UF894,1000_QL80_.jpg', 'Black Panther', 'black panther wakanda movie'],
  ['Spider-Man-Vintage-Movie-Poster-Original.webp', 'Spider-Man Classic', 'spiderman movie', { crop: [0.03, 0.025, 0.03, 0.025] }],
  ['antman-and-the-wasp-md-web.jpg', 'Ant-Man and the Wasp', 'ant man movie'],
  ['images (10).jpeg', 'Loki', 'loki series'],
  ['images (2).jpeg', 'Spider-Man Close-Up', 'spiderman movie'],
  ['images (3).jpeg', 'Spider-Man Skyline', 'spiderman new york movie', { crop: [0.015, 0.01, 0.015, 0.01] }],
  ['images (4).jpeg', 'Spider-Man Night Swing', 'spiderman new york'],
  ['images (5).jpeg', 'Spider-Man 3', 'spiderman venom game'],
  ['images (6).jpeg', 'Spider-Man Homecoming', 'spiderman vulture movie'],
  ['images (7).jpeg', 'Ant-Man and the Wasp Duo', 'ant man movie'],
  ['images (8).jpeg', 'Young Avengers', 'avengers'],
  ['images (9).jpeg', 'Wakanda Forever Reflection', 'black panther shuri movie'],
  ['images.jpeg', 'The Avengers', 'avengers iron man hulk movie'],
];
const retro = [
  ['cb130a3a-a22b-4a7e-b288-14901c7ff392.png', 'Car Wash', 'vintage car typography', { best: true }],
  ['medium-a4-size-vintage-retro-poster-for-wall-decoration-vintage-original-imagsxyv2xzcha4d.webp', 'Camera Head', 'camera collage vintage', { isNew: true, crop: [0.04, 0.028, 0.04, 0.028] }],
  ['vintage-poster-with-illustration-roller-skaters-cassette-radio_1284-47818.avif', '80s Party', 'cassette skates boombox'],
  ['images (1).jpeg', 'Red Car', 'vintage car painting'],
  ['images.jpeg', 'Retro Night', 'gramophone music'],
  ['istockphoto-1360161691-612x612.jpg', 'The Northampton Cyclist', 'cycle bicycle vintage'],
  ['retro-party-colorful-poster-with-pin-up-girl_225004-1023.avif', 'Grange Cafe', 'pin up diner'],
];

export const folders = [
  { folder: 'anime', category: 'Anime', posters: anime },
  { folder: 'mcu', category: 'Marvel', posters: marvel },
  { folder: 'dc poster', category: 'DC', posters: dc },
  { folder: 'cars', category: 'Cars', posters: cars },
  { folder: 'retro', category: 'Retro', posters: retro },
];

/** Files left out on purpose, and why. */
export const skipped = {
  'anime/images (1).jpeg': 'has a "100% premium quality" seller badge printed on it',
  'dc poster/117f1b29091573.55e1adee7b687.webp': 'has unfinished template text ("COPYLINE HERE", "OCTOBER XX")',
  'mcu/images (1).jpeg': 'is a collage of four different posters',
  'custom/Custom-3-piece-split-poster-mockup.avif': 'is a blank mockup template',
  'custom/Custom-4-piece-split-poster-mockup.avif': 'is a blank mockup template',
  'custom/Custom-wall-poster-mockup.webp': 'is a blank mockup template',
  'split posters/cricketmockup-03_1951e31b-2b15-4fa4-a5ec-60a55c1dabca_grande.avif': 'is a photo of a room, not flat artwork',
  'split posters/ieijg_512.jpg': 'is a photo from another listing, not flat artwork',
  'split posters/smtut_512.webp': 'is a photo from another listing, not flat artwork',
  'split posters/xmp7m_512.jpg': 'is a photo from another listing, not flat artwork',
};

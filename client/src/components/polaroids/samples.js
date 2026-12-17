import camera from '../../assets/polaroids/camera.webp';
import figure from '../../assets/polaroids/figure.webp';
import headphones from '../../assets/polaroids/headphones.webp';
import ivy from '../../assets/polaroids/ivy.webp';
import laptop from '../../assets/polaroids/laptop.webp';
import plant from '../../assets/polaroids/plant.webp';
import shelf from '../../assets/polaroids/shelf.webp';
import sofa from '../../assets/polaroids/sofa.webp';

/** Shown until there are pictures in Admin > Polaroid samples. They are parts of the room photo on the home page. */
const OWN = [
  [ivy, 'Ivy on a white shelf', 'sunday light'], [camera, 'A black camera on a shelf'], [sofa, 'A cushion on a red sofa', 'movie night'], [figure, 'A black bear figure'],
  [plant, 'A green plant in a white pot', 'she is growing!'], [headphones, 'Headphones on a wall'], [laptop, 'A laptop on a wooden desk', 'my desk'], [shelf, 'A small plant on a shelf'],
].map(([url, alt, caption]) => ({ _id: alt, url, alt, caption, framed: false }));

/** At least four of the shop's own samples, or the placeholders. */
export const samplesOr = (samples) => (samples?.length >= 4 ? samples : [...(samples || []), ...OWN].slice(0, 8));

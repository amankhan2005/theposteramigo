import fs from 'node:fs/promises';
import { ApiError } from '../utils/ApiError.js';

/** "560001-560005 560008" for each district of each state. Made from India Post's public list. */
const FILE = new URL('../data/pincodes.json', import.meta.url);
let places; // pincode -> { city, state }, filled on the first request

async function load() {
  const map = new Map();
  for (const [state, cities] of Object.entries(JSON.parse(await fs.readFile(FILE, 'utf8')))) {
    for (const [city, ranges] of Object.entries(cities)) {
      for (const range of ranges.split(' ')) {
        const [from, to = from] = range.split('-').map(Number);
        for (let pin = from; pin <= to; pin++) map.set(pin, { city, state });
      }
    }
  }
  return map;
}

/** Fills in the city and state at checkout. Not knowing a pincode is fine: the customer types them instead. */
export async function findPincode(req, res) {
  places ??= load().catch((err) => {
    places = undefined;
    throw err;
  });
  const place = (await places).get(Number(req.valid.params.pincode));
  if (!place) throw new ApiError(404, 'We do not know this pincode');
  res.set('Cache-Control', 'public, max-age=604800').json(place);
}

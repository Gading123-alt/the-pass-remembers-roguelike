// regions.js — the nine regions of the pass, laid out 3×3 from the
// trailhead village (region 1) to the summit shrine (region 9). Altitude
// rises row by row; each region has its own ground, hazards and beasts, so
// the climb reads as a journey, not one big room.

export const REGION_W = 18;
export const REGION_H = 12;
export const WORLD_W = REGION_W * 3;
export const WORLD_H = REGION_H * 3;

export const REGIONS = [
  { n: 1, name: 'Trailhead Village', altitude: 1420, ground: 'grass', flora: 0.16,
    beasts: [], note: 'Smoke, dogs, and people who remember your name.' },
  { n: 2, name: 'Pine Hollow', altitude: 1680, ground: 'grass', flora: 0.30,
    beasts: ['wolf', 'raven'], note: 'The hermit keeps his camp under the leaning pine.' },
  { n: 3, name: 'Meltwater Ford', altitude: 1810, ground: 'grass', flora: 0.14,
    beasts: ['goat', 'raven'], note: 'The river is loud here, and the bridge is older than the village.' },
  { n: 4, name: 'Scree Stair', altitude: 2140, ground: 'scree', flora: 0.06,
    beasts: ['goat', 'lynx'], note: 'Every step announces you to the whole slope.' },
  { n: 5, name: 'Shrine of Echoes', altitude: 2330, ground: 'trail', flora: 0.10,
    beasts: ['cultist', 'wolf'], note: 'Bells nobody rings, answering bells nobody hears.' },
  { n: 6, name: 'Bear Hollow', altitude: 2510, ground: 'grass', flora: 0.22,
    beasts: ['bear', 'wolf'], note: 'Claw marks at head height. Old ones. Fresh ones.' },
  { n: 7, name: 'Black Ice Shelf', altitude: 2890, ground: 'snow', flora: 0.02,
    beasts: ['lynx', 'wraith'], note: 'The ice holds the sky and gives back nothing.' },
  { n: 8, name: 'Curse Mist Gully', altitude: 3120, ground: 'snow', flora: 0.03,
    beasts: ['wraith', 'cultist'], note: 'The mist here has opinions about the living.' },
  { n: 9, name: 'Summit Shrine', altitude: 3408, ground: 'snow', flora: 0.0,
    beasts: ['wraith', 'lynx'], note: 'Where the pass ends and the weather begins.' },
];

export function regionIndexAt(x, y) {
  const rx = Math.min(2, Math.max(0, Math.floor(x / REGION_W)));
  const ry = Math.min(2, Math.max(0, Math.floor(y / REGION_H)));
  // Region numbers climb: bottom row is 1-3, top row is 7-9.
  return (2 - ry) * 3 + rx;
}

export function regionAt(x, y) {
  return REGIONS[regionIndexAt(x, y)];
}

export function regionBounds(index) {
  const rx = index % 3;
  const ry = 2 - Math.floor(index / 3);
  return { x0: rx * REGION_W, y0: ry * REGION_H, x1: rx * REGION_W + REGION_W - 1, y1: ry * REGION_H + REGION_H - 1 };
}

export function regionCenter(index) {
  const b = regionBounds(index);
  return { x: Math.floor((b.x0 + b.x1) / 2), y: Math.floor((b.y0 + b.y1) / 2) };
}

export function altitudeAt(x, y) {
  return regionAt(x, y).altitude;
}

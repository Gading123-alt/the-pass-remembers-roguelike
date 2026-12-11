// tiles.js — the pass alphabet. Every glyph the mountain is drawn with,
// what it costs to cross, and which piece of gear answers it. The judge
// reads the map at a glance, so each hazard has one glyph, one colour and
// one plain-words name that the HUD can say out loud.

export const TILE = {
  trail:    { glyph: '.', name: 'packed trail',      fg: '#8a7a5c', walk: 1 },
  grass:    { glyph: ',', name: 'alpine grass',      fg: '#6f9e57', walk: 1 },
  pine:     { glyph: '♣', name: 'pine',              fg: '#2e6b3e', walk: 0 },
  rock:     { glyph: '#', name: 'rock wall',         fg: '#9aa3ad', walk: 0 },
  cliff:    { glyph: '▲', name: 'cliff face',        fg: '#c8ccd2', walk: 0 },
  scree:    { glyph: ':', name: 'loose scree',       fg: '#b09a72', walk: 2, noisy: true },
  snow:     { glyph: '*', name: 'deep snow',         fg: '#e8f2fb', walk: 2, cold: true },
  ice:      { glyph: '~', name: 'black ice',         fg: '#9fd8ef', walk: 1, slippery: true, gear: 'crampons' },
  river:    { glyph: '≈', name: 'meltwater river',   fg: '#4f9fd8', walk: 0 },
  bridge:   { glyph: '=', name: 'rope bridge',       fg: '#c9a35f', walk: 1, fragile: true },
  broken:   { glyph: 'x', name: 'broken bridge',     fg: '#8a5a3a', walk: 0, gear: 'rope' },
  cave:     { glyph: 'o', name: 'dark cave mouth',   fg: '#5a5a72', walk: 1, dark: true, gear: 'lantern' },
  mist:     { glyph: '§', name: 'curse mist',        fg: '#b48ce0', walk: 1, cursed: true, gear: 'ward' },
  drift:    { glyph: '▓', name: 'storm drift',       fg: '#ffffff', walk: 0 },
  shrine:   { glyph: '†', name: 'wayside shrine',    fg: '#ffd977', walk: 1 },
  sign:     { glyph: '!', name: 'weathered signpost',fg: '#d8c49a', walk: 1 },
  spring:   { glyph: '♨', name: 'hot spring',        fg: '#ffb37a', walk: 1, heals: true },
  cache:    { glyph: '▣', name: 'frozen cache',      fg: '#d8b25f', walk: 1 },
  camp:     { glyph: '⌂', name: 'hermit camp',       fg: '#ffb37a', walk: 1 },
  village:  { glyph: '⌂', name: 'trailhead village', fg: '#ffd977', walk: 1 },
  summit:   { glyph: '✦', name: 'summit shrine',     fg: '#fff3b0', walk: 1 },
  stone:    { glyph: '◆', name: 'curse stone',       fg: '#c09aff', walk: 1 },
  trap:     { glyph: '◉', name: 'beast trap',        fg: '#e08a5a', walk: 1 },
  fire:     { glyph: '♨', name: 'ember fire',        fg: '#ff8a3a', walk: 1, burns: true },
  high:     { glyph: '^', name: 'high ground',       fg: '#d8c49a', walk: 1, high: true },
  bones:    { glyph: '☠', name: 'old bones',         fg: '#cfc8b8', walk: 1 },
  flowers:  { glyph: '❀', name: 'alpine flowers',    fg: '#ef9fc0', walk: 1 },
};

export function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return TILE.cliff;
  return TILE[world.tiles[y * world.w + x]] || TILE.trail;
}

export function tileKeyAt(world, x, y) {
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return 'cliff';
  return world.tiles[y * world.w + x];
}

export function setTile(world, x, y, key) {
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return;
  world.tiles[y * world.w + x] = key;
}

// Can the adventurer step here, given the gear on their back?
// Returns { ok, reason } — the reason is shown in the choices bar, so a
// blocked step always teaches which gear would open it.
export function canStep(world, x, y, gear) {
  const key = tileKeyAt(world, x, y);
  const t = TILE[key];
  if (key === 'broken') {
    return gear.has('rope')
      ? { ok: true, reason: 'Your rope makes the broken bridge crossable.' }
      : { ok: false, reason: 'Broken bridge — a rope would get you across.' };
  }
  if (!t.walk) return { ok: false, reason: t.name[0].toUpperCase() + t.name.slice(1) + ' blocks the way.' };
  if (key === 'ice' && !gear.has('crampons')) {
    return { ok: true, reason: 'Black ice without crampons: you will slide.', slide: true };
  }
  if (key === 'cave' && !gear.has('lantern')) {
    return { ok: true, reason: 'Pitch dark without a storm lantern.', dark: true };
  }
  if (key === 'mist' && !gear.has('ward')) {
    return { ok: true, reason: 'Curse mist without a ward charm drains warmth.', cursed: true };
  }
  return { ok: true, reason: '' };
}

export const DIRS = [
  { dx: 0, dy: -1, name: 'north' }, { dx: 0, dy: 1, name: 'south' },
  { dx: -1, dy: 0, name: 'west' }, { dx: 1, dy: 0, name: 'east' },
  { dx: -1, dy: -1, name: 'northwest' }, { dx: 1, dy: -1, name: 'northeast' },
  { dx: -1, dy: 1, name: 'southwest' }, { dx: 1, dy: 1, name: 'southeast' },
];

export function dist(ax, ay, bx, by) {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

export function describeTile(world, x, y) {
  const t = tileAt(world, x, y);
  return t.glyph + ' ' + t.name + (t.gear ? ' (answered by ' + t.gear + ')' : '');
}

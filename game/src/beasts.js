// beasts.js — the pass's inhabitants. Each beast is a different tactical
// question, not a different number: wolves flank, goats telegraph a charge
// you can sidestep, the lynx pounces along a marked line, wraiths come
// through stone and only silver bites them, cultists keep their distance
// and throw, the bear shoves you toward the drop, ravens steal.

export const BEASTS = {
  wolf: {
    glyph: 'w', name: 'pass wolf', fg: '#c8ccd2', hp: 6, dmg: 1, speed: 1,
    ai: 'flank', pack: true,
    tell: 'Wolves circle to flank: back to a wall, or feed one and break the pack.',
    lore: 'The pass wolves remember who fed them. Everyone says so.',
  },
  goat: {
    glyph: 'g', name: 'scree goat', fg: '#e8dcc0', hp: 5, dmg: 2, speed: 1,
    ai: 'charge',
    tell: 'The goat paws the scree and lines up its charge — sidestep the marked line.',
    lore: 'A goat that misses charges the mountain instead. The mountain wins.',
  },
  lynx: {
    glyph: 'l', name: 'snow lynx', fg: '#f0c98a', hp: 5, dmg: 2, speed: 1,
    ai: 'pounce',
    tell: 'The lynx crouches: its pounce lands on the marked tile next turn.',
    lore: 'You never see the lynx twice. The second time is the pounce.',
  },
  wraith: {
    glyph: 'W', name: 'mist wraith', fg: '#c09aff', hp: 7, dmg: 2, speed: 1,
    ai: 'phase', silverOnly: true, throughStone: true,
    tell: 'Only a silver blade bites a wraith. Lantern light slows it.',
    lore: 'Climbers who never came down, still looking for the trail.',
  },
  cultist: {
    glyph: 'c', name: 'bell cultist', fg: '#e08ab0', hp: 6, dmg: 1, speed: 1,
    ai: 'keepDistance', ranged: 4,
    tell: 'The cultist keeps 4 tiles away and throws bell-metal. Close the gap or break line of sight.',
    lore: 'They ring for the summit. The summit has not answered yet.',
  },
  bear: {
    glyph: 'B', name: 'hollow bear', fg: '#b07a4a', hp: 14, dmg: 3, speed: 1,
    ai: 'shove', knockback: 2,
    tell: 'The bear shoves you 2 tiles — never fight it with a drop or river at your back.',
    lore: 'The hollow bear is older than the trail and intends to stay that way.',
  },
  raven: {
    glyph: 'r', name: 'thief raven', fg: '#7a8aa8', hp: 3, dmg: 1, speed: 2,
    ai: 'steal',
    tell: 'The raven dives for your pack: it steals a small item and flees to its nest.',
    lore: 'Every shiny thing on this mountain is in a raven nest somewhere.',
  },
  beast: {
    glyph: 'Ω', name: 'the Pale Beast', fg: '#ffffff', hp: 22, dmg: 4, speed: 1,
    ai: 'boss', knockback: 1,
    tell: 'The Pale Beast: drive it off with three wounds, a baited trap, or silver.',
    lore: 'It was white before the snow was. The village stopped naming it.',
  },
};

export function makeBeast(kind, x, y, rng) {
  const base = BEASTS[kind];
  return {
    kind, x, y, hp: base.hp, maxHp: base.hp,
    state: 'idle', // idle | hunt | telegraph | flee | fed | driven
    telegraph: null, // {x, y, dx, dy} marked danger
    memory: 0, // turns it remembers you after losing sight
    id: kind + '-' + x + '-' + y + '-' + (rng ? rng.int(1e9) : 0),
  };
}

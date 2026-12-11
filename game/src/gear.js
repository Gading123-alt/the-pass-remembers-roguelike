// gear.js — what you carry decides what the mountain lets you do.
// Five pieces of found gear each answer one named danger; consumables turn
// an ordinary encounter into a choice. The HUD lists gear with the danger
// it gates, so the decision is visible before it is needed.

export const GEAR = {
  crampons: { glyph: '≋', name: 'crampons', fg: '#9fd8ef', slot: 'feet',
    gates: 'black ice', desc: 'Iron teeth for your boots. Ice stops sliding you.' },
  rope: { glyph: '∿', name: 'climbing rope', fg: '#c9a35f', slot: 'pack',
    gates: 'broken bridge', desc: 'Thirty metres of good rope. Broken bridges and drops become doors.' },
  lantern: { glyph: '☀', name: 'storm lantern', fg: '#ffd977', slot: 'hand',
    gates: 'dark caves', desc: 'Sees in caves, slows wraiths, keeps the storm at arm\u2019s length.' },
  cloak: { glyph: '♠', name: 'wolf-fur cloak', fg: '#c8ccd2', slot: 'body',
    gates: 'deep snow cold', desc: 'Warmth in deep snow; wolves hesitate at the smell of kin.' },
  silver: { glyph: '†', name: 'silver blade', fg: '#eef2f8', slot: 'hand',
    gates: 'wraiths & the Pale Beast', desc: 'The only edge a wraith respects.' },
  ward: { glyph: '◍', name: 'ward charm', fg: '#c09aff', slot: 'neck',
    gates: 'curse mist', desc: 'A bell-metal charm. Curse mist slides off you.' },
};

export const CONSUMABLES = {
  potion: { glyph: '!', name: 'ember potion', fg: '#ff9a5a', verb: 'Drink',
    desc: 'Restores 8 health and full warmth.' },
  oil: { glyph: '♨', name: 'ember oil', fg: '#ff8a3a', verb: 'Throw oil',
    desc: 'A line of fire for 3 turns. Beasts will not cross it; wraiths hate it.' },
  stone: { glyph: '•', name: 'throwing stone', fg: '#b8bcc2', verb: 'Throw stone',
    desc: 'Noise where it lands. Wolves and goats investigate the wrong place.' },
  meat: { glyph: '♣', name: 'dried meat', fg: '#e08a6a', verb: 'Offer meat',
    desc: 'Feed a wolf or bait the trap. The pass remembers kindness.' },
  flare: { glyph: '✸', name: 'signal flare', fg: '#ffe28a', verb: 'Light flare',
    desc: 'Blinds everything watching for 2 turns. A clean escape.' },
};

export function gearList(gearSet) {
  return [...gearSet].map((k) => GEAR[k]).filter(Boolean);
}

export function missingGear(gearSet) {
  return Object.keys(GEAR).filter((k) => !gearSet.has(k));
}

// The one-line summary the HUD and screenshots show: gear = doors opened.
export function gearSummary(gearSet) {
  const list = gearList(gearSet);
  if (!list.length) return 'bare hands — every danger is a wall';
  return list.map((g) => g.name + ' → ' + g.gates).join(' · ');
}

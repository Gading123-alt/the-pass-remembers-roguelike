// events.js — the pass interrupts. Seeded set-pieces placed by worldgen:
// a stranded climber who tests you, a frozen cache that asks a question, a
// hot spring, an echo cave, a raven nest full of other people's shiny
// things. Each is a choice with a deed attached, never a free lunch.

export const EVENTS = {
  climber: {
    glyph: '@', name: 'stranded climber Tomas', fg: '#ffd977',
    prompt: 'Tomas is pinned by a fallen pine, leg bent wrong. “Please — I can\u2019t feel it. Don\u2019t leave me for the weather.”',
    choices: [
      { key: '1', label: 'Free him and carry him to the hermit (slow, heavy)', deed: 'helpedClimber' },
      { key: '2', label: 'Splint his leg, leave food, go on', deed: null },
      { key: '3', label: 'Walk away. The summit will not wait.', deed: 'leftClimber' },
    ],
  },
  cache: {
    glyph: '▣', name: 'frozen cache', fg: '#d8b25f',
    prompt: 'A cache frozen into the ice: potions, meat, oil — left by climbers who meant to return.',
    choices: [
      { key: '1', label: 'Take everything', deed: 'stoleCache' },
      { key: '2', label: 'Take half, leave half for the next climber', deed: 'sharedCache' },
      { key: '3', label: 'Leave it sealed', deed: null },
    ],
  },
  shrine: {
    glyph: '†', name: 'wayside shrine', fg: '#ffd977',
    prompt: 'Coins, ribbons and a hundred carved names. The offering bowl is full; the warning bell is silent.',
    choices: [
      { key: '1', label: 'Leave an offering (a stone, a coin, a promise)', deed: 'offeredShrine' },
      { key: '2', label: 'Take the shrine coins', deed: 'robbedShrine' },
      { key: '3', label: 'Read the names and move on', deed: null },
    ],
  },
  spring: {
    glyph: '♨', name: 'hot spring', fg: '#ffb37a',
    prompt: 'Steam, sulphur, and water hot enough to argue with winter.',
    choices: [
      { key: '1', label: 'Soak: restore health and warmth (takes time)', deed: null },
      { key: '2', label: 'Fill a flask and go', deed: null },
    ],
  },
  nest: {
    glyph: '◍', name: 'raven nest', fg: '#7a8aa8',
    prompt: 'A raven nest glittering with stolen buckles, a silver spoon, and something that might be yours.',
    choices: [
      { key: '1', label: 'Climb up and reclaim the shiny things', deed: null },
      { key: '2', label: 'Leave the ravens their treasury', deed: null },
    ],
  },
  echo: {
    glyph: 'o', name: 'echo cave', fg: '#9fd8ef',
    prompt: 'The cave repeats your breathing back, half a second late and an octave lower.',
    choices: [
      { key: '1', label: 'Call the quest name into the dark', deed: null },
      { key: '2', label: 'Back away quietly', deed: null },
    ],
  },
};

export function eventAt(world, x, y) {
  return world.events.find((e) => e.x === x && e.y === y && !e.resolved) || null;
}

export function unresolvedEvents(world) {
  return world.events.filter((e) => !e.resolved);
}

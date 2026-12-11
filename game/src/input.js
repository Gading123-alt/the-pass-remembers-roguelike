// input.js — keyboard turns. Arrows, WASD and vi-keys all climb; number
// keys spend pack items; E interacts; the title screen takes a typed seed.

const MOVE_KEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  q: [-1, -1], e: null, // e is interact, handled below
};

const ITEM_KEYS = { 1: 'potion', 3: 'stone', 4: 'oil', 5: 'meat', 6: 'flare' };

export function keyToAction(key, state) {
  if (state.pendingEvent) {
    const idx = ['1', '2', '3'].indexOf(key);
    if (idx >= 0) return { type: 'eventChoice', index: idx };
    return null;
  }
  if (key === 'e' || key === 'E' || key === 'Enter') return { type: 'interact' };
  if (key === '.' || key === ' ') return { type: 'wait' };
  if (ITEM_KEYS[key]) return { type: 'item', kind: ITEM_KEYS[key] };
  const move = MOVE_KEYS[key] || MOVE_KEYS[key.toLowerCase()];
  if (move) return { type: 'move', dx: move[0], dy: move[1] };
  return null;
}

export const KEY_HELP = 'arrows/WASD move · bump to strike · E interact · 1 potion 3 stone 4 oil 5 meat 6 flare · . wait · M mute · R new seed';

export function attachInput(handlers) {
  window.addEventListener('keydown', (ev) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(ev.key)) ev.preventDefault();
    handlers.onKey(ev.key);
  });
}

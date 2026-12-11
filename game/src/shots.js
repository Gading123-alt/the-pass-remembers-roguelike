// shots.js — screenshot scenes, staged by really playing. Each ?shot=
// scene drives the autopilot (or a scripted hand) into a genuine game
// state — cover mid-encounter with telegraphs marked, the storm return,
// the outcome report — then freezes it for the camera. Real renders of
// the game's own code, never composited.

import { newRun } from './state.js';
import { act } from './actions.js';
import { autopilotAction } from './autopilot.js';
import { record } from './deeds.js';

function playTurns(state, turns, stopWhen) {
  for (let i = 0; i < turns && state.phase === 'play'; i++) {
    if (stopWhen && stopWhen(state)) break;
    act(state, autopilotAction(state));
  }
  return state;
}

const SEED_CANDIDATES = ['EMBER-7', 'EMBER-3', 'WOLF-9', 'BELL-4', 'PASS-12', 'STORM-5', 'RELIC-2', 'CURSE-8'];

function trySeeds(seed, stage, accept) {
  const candidates = [seed, ...SEED_CANDIDATES.filter((s) => s !== seed)];
  let best = null;
  for (const candidate of candidates) {
    const state = stage(newRun(candidate));
    if (accept(state)) return state;
    if (!best || state.turn > best.turn) best = state;
  }
  return best;
}

export function stageShot(name, seed) {
  const baseSeed = seed || 'EMBER-7';
  if (name === 'cover') {
    // Mid-climb, alive, gear in pack, clue known, deeds on the ledger.
    const state = trySeeds(baseSeed,
      (s) => playTurns(s, 300, (st) => st.player.gear.size >= 3 && st.clueKnown &&
        st.ledger.deeds.length >= 1 && st.player.hp >= 14),
      (s) => s.phase === 'play' && s.player.gear.size >= 3 && s.clueKnown && s.player.hp >= 12);
    state.fx.push({ kind: 'burst', x: state.player.x + 2, y: state.player.y, color: '#ffd977' });
    state.fx.push({ kind: 'float', x: state.player.x + 2, y: state.player.y - 1, text: '-4', color: '#ffd977' });
    return state;
  }
  if (name === 'encounter') {
    // An ordinary encounter with a real choice, well into the climb:
    // a telegraph marked or a pack hunting, choices bar naming options.
    return trySeeds(baseSeed,
      (s) => playTurns(s, 500, (st) => st.turn > 70 && st.clueKnown &&
        (st.world.beasts.some((b) => b.state === 'telegraph') ||
          st.world.beasts.filter((b) => b.state === 'hunt').length >= 2)),
      (s) => s.phase === 'play' && s.turn > 70);
  }
  if (name === 'return') {
    // The storm-changed pass on the way back down, still alive in it.
    return trySeeds(baseSeed,
      (s) => { playTurns(s, 1600, (st) => st.questDone); return playTurns(s, 35); },
      (s) => s.phase === 'play' && s.questDone && s.world.storm);
  }
  if (name === 'end') {
    // A real ending, preferably a win with deeds on the ledger.
    return trySeeds(baseSeed,
      (s) => playTurns(s, 2400, (st) => st.phase !== 'play'),
      (s) => s.phase === 'win');
  }
  return newRun(baseSeed);
}

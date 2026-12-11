// state.js — one run of the pass. Pure logic, no DOM: the browser, the
// autopilot and the test suite all drive the same state machine, so what
// is tested is exactly what is played.

import { Rng } from './rng.js';
import { generateWorld, applyStorm } from './worldgen.js';
import { makeLedger, record, has, scoreBonus } from './deeds.js';
import { regionAt } from './regions.js';
import { tileKeyAt, dist } from './tiles.js';
import { WEATHER_LINES, EPITAPHS } from './lore.js';
import { elderReaction } from './deeds.js';

export function newRun(seedText) {
  const world = generateWorld(seedText);
  const state = {
    seed: String(seedText),
    world,
    rng: new Rng(seedText + ':run'),
    turn: 0,
    phase: 'play', // play | event | dead | win
    player: {
      x: world.start.x, y: world.start.y,
      hp: 32, maxHp: 32, warmth: 100, stamina: 100,
      gear: new Set(), items: { potion: 2, oil: 1, stone: 3, meat: 2, flare: 1 },
      carryingRelic: false, beastWounds: 0, stonesBroken: 0,
    },
    ledger: makeLedger(),
    log: [],
    fx: [],
    explored: new Set(),
    clueKnown: false,
    questDone: false,
    weather: 'clear',
    noise: null,
    fires: [],
    blindTurns: 0,
    kills: 0,
    deathCause: null,
    lastHurtBy: null,
    pendingEvent: null,
    talkedHermit: false,
    score: 0,
  };
  state.log.push('Seed ' + state.seed + ' — ' + world.quest.title + '. ' + world.quest.brief);
  state.log.push('Elder Mara: “Up the pass, do the deed, and come back down before the storm collects. The hermit in Pine Hollow knows the true clue.”');
  return state;
}

export function questProgress(state) {
  const q = state.world.quest;
  const p = state.player;
  if (q.kind === 'relic') return p.carryingRelic ? 'Relic in hand — get it home' : 'Relic waits at the summit shrine';
  if (q.kind === 'curse') return 'Curse stones broken: ' + p.stonesBroken + '/3 (low to high)';
  return 'Pale Beast wounds: ' + p.beastWounds + '/3, or bait the trap ◉';
}

export function checkQuestDone(state) {
  if (state.questDone) return;
  const q = state.world.quest;
  const p = state.player;
  let done = false;
  if (q.kind === 'relic' && p.carryingRelic) done = true;
  if (q.kind === 'curse' && p.stonesBroken >= 3) done = true;
  if (q.kind === 'beast') {
    const beast = state.world.beasts.find((b) => b.kind === 'beast');
    if (beast && (beast.state === 'driven' || beast.state === 'dead')) done = true;
  }
  if (done) {
    state.questDone = true;
    state.log.push('QUEST DONE: ' + q.title + '. ' + q.returnTwist);
    state.log.push(WEATHER_LINES.storm);
    const drifts = applyStorm(state.world, state.rng.fork('storm'), p.gear);
    state.weather = 'storm';
    state.log.push('Snowdrifts (' + drifts + ') choke the trail; the rope bridge has broken. ' +
      (p.gear.has('rope') ? 'Your rope answers that.' : 'Without a rope, find another way across the river.'));
    if (has(state.ledger, 'fedWolf')) state.log.push('Shapes move with you in the storm — the wolves you fed are escorting you down.');
  }
}

export function checkWin(state) {
  if (!state.questDone || state.phase !== 'play') return;
  const s = state.world.start;
  if (dist(state.player.x, state.player.y, s.x, s.y) <= 1) {
    state.phase = 'win';
    state.score = computeScore(state);
    state.log.push(elderReaction(state.ledger, 'win'));
  }
}

export function computeScore(state) {
  const p = state.player;
  let score = 0;
  if (state.questDone) score += 500;
  score += p.hp * 10;
  score += p.gear.size * 40;
  score += state.kills * 15;
  score += scoreBonus(state.ledger);
  score -= Math.floor(state.turn / 4);
  if (state.phase === 'win') score += 300;
  return Math.max(0, score);
}

export function gradeFor(score) {
  if (score >= 1100) return 'S — Legend of the Pass';
  if (score >= 900) return 'A — Storm Walker';
  if (score >= 700) return 'B — Pass Runner';
  if (score >= 500) return 'C — Came Back Down';
  if (score >= 300) return 'D — Turned Back in Time';
  return 'E — The Mountain Decided';
}

export function outcomeReport(state) {
  const region = regionAt(state.player.x, state.player.y);
  const lines = [];
  if (state.phase === 'win') {
    lines.push('YOU CAME BACK DOWN. ' + state.world.quest.title + ' — done.');
  } else if (state.phase === 'dead') {
    lines.push('THE RUN ENDS in ' + region.name + ' (region ' + region.n + '/9, ' + region.altitude + ' m).');
    lines.push(EPITAPHS[state.deathCause] || EPITAPHS.storm);
  }
  lines.push('Seed ' + state.seed + ' · ' + state.turn + ' turns · ' + state.kills + ' beasts down · gear found ' + state.player.gear.size + '/6');
  lines.push('Score ' + computeScore(state) + ' — ' + gradeFor(computeScore(state)));
  return lines;
}

export function weatherTick(state) {
  if (state.world.storm) { state.weather = 'storm'; return; }
  const region = regionAt(state.player.x, state.player.y);
  if (region.n >= 7 && state.turn % 40 === 39) {
    state.weather = state.weather === 'snow' ? 'wind' : 'snow';
    state.log.push(WEATHER_LINES[state.weather]);
  }
}

export function environmentTick(state) {
  const p = state.player;
  const key = tileKeyAt(state.world, p.x, p.y);
  const region = regionAt(p.x, p.y);
  // Warmth: altitude, snow, mist and storm all tax it; cloak and lantern pay.
  let drain = 0;
  if (region.n >= 8) drain += 1;
  if (key === 'snow' && !p.gear.has('cloak') && state.turn % 2 === 0) drain += 1;
  if (key === 'mist' && !p.gear.has('ward')) drain += has(state.ledger, 'robbedShrine') ? 4 : 2;
  if (state.world.storm && !p.gear.has('lantern')) drain += 1;
  if (key === 'spring' || region.n <= 2) drain = -6;
  p.warmth = Math.max(0, Math.min(100, p.warmth - drain));
  if (p.warmth <= 0 && state.turn % 3 === 0) {
    p.hp -= 1;
    state.lastHurtBy = 'cold';
    state.log.push('The cold is eating you. Warmth gone — find shelter, spring, or potion.');
    if (p.hp <= 0) { state.phase = 'dead'; state.deathCause = 'cold'; }
  }
  if (key === 'fire') {
    p.hp -= 2;
    state.log.push('You stand in your own ember fire. Bold. Costly.');
    if (p.hp <= 0) { state.phase = 'dead'; state.deathCause = 'storm'; }
  }
  // Fires burn down.
  for (const fire of state.fires) {
    fire.turns--;
    if (fire.turns <= 0 && tileKeyAt(state.world, fire.x, fire.y) === 'fire') {
      state.world.tiles[fire.y * state.world.w + fire.x] = fire.was || 'trail';
    }
  }
  state.fires = state.fires.filter((f) => f.turns > 0);
  if (state.blindTurns > 0) state.blindTurns--;
  if (state.noise && --state.noise.turns <= 0) state.noise = null;
}

export function recordDeed(state, deed) {
  record(state.ledger, deed, state.turn);
}

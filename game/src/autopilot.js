// autopilot.js — a competent climber in code. It proves the cold-play
// gate (menu → quest → storm → home or death, no human clicks), drives
// the demo mode, and stages screenshot scenes by actually playing.

import { findPath } from './path.js';
import { dist } from './tiles.js';
import { nearestBeast } from './actions.js';
import { regionCenter } from './regions.js';

export function autopilotAction(state) {
  const p = state.player;
  if (state.pendingEvent) {
    // The autopilot is decent: helps, shares, offers.
    return { type: 'eventChoice', index: 0 };
  }
  // Survival first.
  if (p.hp <= 12 && p.items.potion > 0) return { type: 'item', kind: 'potion' };
  const threat = nearestBeast(state, 2);
  const hunters = state.world.beasts.filter((b) => b.state === 'hunt' && dist(b.x, b.y, p.x, p.y) <= 3);
  if (hunters.length >= 2 && p.items.flare > 0 && p.hp <= 18) return { type: 'item', kind: 'flare' };
  if (threat && p.hp <= 9 && dist(threat.x, threat.y, p.x, p.y) <= 1 && threat.kind !== 'wolf') {
    // Break away toward the village rather than trade blows at low health.
    return stepToward(state, state.world.start.x, state.world.start.y);
  }
  if (threat && threat.state === 'telegraph') {
    // Sidestep perpendicular to the marked line.
    const tg = threat.telegraph;
    if (tg.kind === 'pounce') return stepToward(state, p.x + 1, p.y);
    return stepToward(state, p.x + (tg.dy !== 0 ? 1 : 0), p.y + (tg.dx !== 0 ? 1 : 0));
  }
  if (threat && threat.kind === 'wolf' && p.items.meat > 0 && dist(threat.x, threat.y, p.x, p.y) <= 3) {
    return { type: 'item', kind: 'meat' };
  }
  if (threat && dist(threat.x, threat.y, p.x, p.y) <= 1 && threat.kind !== 'wraith') {
    return { type: 'move', dx: Math.sign(threat.x - p.x), dy: Math.sign(threat.y - p.y) };
  }
  if (threat && threat.kind === 'wraith' && !p.gear.has('silver') && p.items.oil > 0) {
    return { type: 'item', kind: 'oil' };
  }
  const goal = currentGoal(state);
  if (!goal) return { type: 'wait' };
  if (dist(p.x, p.y, goal.x, goal.y) <= (goal.radius ?? 0)) {
    if (goal.act === 'strike') {
      return { type: 'move', dx: Math.sign(goal.x - p.x), dy: Math.sign(goal.y - p.y) };
    }
    if (goal.act === 'bait') return { type: 'item', kind: 'meat' };
    if (goal.act === 'step') return stepToward(state, goal.x, goal.y);
    return { type: 'interact' };
  }
  return stepToward(state, goal.x, goal.y);
}

function stepToward(state, tx, ty) {
  const p = state.player;
  const path = findPath(state.world, p.x, p.y, tx, ty, p.gear);
  if (path && path.length > 1) {
    return { type: 'move', dx: path[1].x - p.x, dy: path[1].y - p.y };
  }
  // Blocked (a beast in the doorway, a drift): sidestep deterministically
  // instead of waiting forever — the cold-play gate forbids hangs.
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1]];
  const start = state.turn % dirs.length;
  for (let i = 0; i < dirs.length; i++) {
    const [dx, dy] = dirs[(start + i) % dirs.length];
    const probe = findPath(state.world, p.x + dx, p.y + dy, tx, ty, p.gear);
    if (probe) return { type: 'move', dx, dy };
  }
  // Truly boxed in: move anywhere walkable; never wait twice in a row.
  for (let i = 0; i < dirs.length; i++) {
    const [dx, dy] = dirs[(start + i) % dirs.length];
    if (findPath(state.world, p.x, p.y, p.x + dx, p.y + dy, p.gear)) {
      return { type: 'move', dx, dy };
    }
  }
  return { type: 'wait' };
}

export function currentGoal(state) {
  const p = state.player;
  const world = state.world;
  if (state.questDone) return { x: world.start.x, y: world.start.y, radius: 1 };
  if (!state.clueKnown && world.hermit) {
    return { x: world.hermit.x, y: world.hermit.y, radius: 2 };
  }
  // Collect gear on the way up when it is close.
  const drop = world.gearDrops.find((d) => !d.taken && dist(d.x, d.y, p.x, p.y) <= 9);
  if (drop) return { x: drop.x, y: drop.y, radius: 0, act: 'step' };
  const q = world.quest;
  if (q.kind === 'relic' && world.relic && !world.relic.taken) {
    return { x: world.relic.x, y: world.relic.y, radius: 1 };
  }
  if (q.kind === 'curse') {
    const next = world.stones.find((s) => !s.broken && s.order === p.stonesBroken + 1);
    if (next) return { x: next.x, y: next.y, radius: 1 };
  }
  if (q.kind === 'beast') {
    const beast = world.beasts.find((b) => b.kind === 'beast');
    if (world.trap && !world.trap.baited && p.items.meat > 0) {
      return { x: world.trap.x, y: world.trap.y, radius: 1, act: 'bait' };
    }
    if (beast && beast.state !== 'driven' && beast.state !== 'dead') {
      return { x: beast.x, y: beast.y, radius: 1, act: 'strike' };
    }
  }
  const summit = regionCenter(8);
  return { x: summit.x, y: summit.y, radius: 1 };
}

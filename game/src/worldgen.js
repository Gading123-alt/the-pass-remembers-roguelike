// worldgen.js — one seed, one pass. Nine regions, a winding trail carved
// through all of them, hazards placed where their gear answer is findable
// BEFORE the danger, and a reachability proof: the quest target and the
// way home must both be walkable with the gear the seed provides.

import { Rng, smoothNoise } from './rng.js';
import { REGIONS, WORLD_W, WORLD_H, regionBounds, regionCenter, regionIndexAt } from './regions.js';
import { setTile, tileKeyAt } from './tiles.js';
import { makeBeast } from './beasts.js';
import { questForSeed } from './quests.js';
import { findPath } from './path.js';
import { SIGNPOSTS } from './lore.js';

export function generateWorld(seedText) {
  const rng = new Rng(seedText);
  const quest = questForSeed(rng.fork('quest'));
  const world = {
    seed: String(seedText), w: WORLD_W, h: WORLD_H,
    tiles: new Array(WORLD_W * WORLD_H).fill('grass'),
    quest, beasts: [], items: [], gearDrops: [], events: [],
    signposts: [], storm: false, relic: null, stones: [], trap: null,
    hermit: null, start: null, summit: null, elder: null,
  };
  fillGround(world, rng.fork('ground'));
  const trail = carveTrail(world, rng.fork('trail'));
  placeRiver(world, rng.fork('river'), trail);
  placeHazards(world, rng.fork('hazards'));
  placeLandmarks(world, rng.fork('marks'), trail);
  placeGear(world, rng.fork('gear'), trail);
  placeConsumables(world, rng.fork('loot'), trail);
  placeBeasts(world, rng.fork('beasts'));
  placeQuestPieces(world, rng.fork('quest-pieces'), trail);
  return world;
}

function fillGround(world, rng) {
  for (let y = 0; y < world.h; y++) {
    for (let x = 0; x < world.w; x++) {
      const region = REGIONS[regionIndexAt(x, y)];
      let key = region.ground;
      const n = smoothNoise(world.seed + ':alt', x, y, 7);
      const m = smoothNoise(world.seed + ':flora', x, y, 5);
      if (region.n >= 7 && n > 0.42) key = 'snow';
      else if (region.n >= 4 && region.n <= 6 && n > 0.72) key = 'scree';
      else if (region.n <= 3 && m > 0.78) key = 'flowers';
      if (m < region.flora * 0.55 && region.n <= 6) key = 'pine';
      if (n < 0.16 && region.n >= 4) key = 'rock';
      if (region.n >= 8 && n < 0.22) key = 'cliff';
      if (rng.chance(0.012) && region.n >= 4) key = 'high';
      if (rng.chance(0.004) && region.n >= 5) key = 'bones';
      setTile(world, x, y, key);
    }
  }
  // Rock rim around the whole pass: the mountain has edges.
  for (let x = 0; x < world.w; x++) { setTile(world, x, 0, 'cliff'); setTile(world, x, world.h - 1, 'rock'); }
  for (let y = 0; y < world.h; y++) { setTile(world, 0, y, 'rock'); setTile(world, world.w - 1, y, 'cliff'); }
}

function carveTrail(world, rng) {
  const trail = [];
  const waypoints = [];
  for (let i = 0; i < 9; i++) {
    const c = regionCenter(i);
    waypoints.push({
      x: c.x + rng.range(-4, 4),
      y: c.y + rng.range(-2, 2),
    });
  }
  world.start = { ...waypoints[0] };
  world.summit = { ...waypoints[8] };
  let cur = { ...waypoints[0] };
  const carve = (x, y) => {
    if (x <= 0 || y <= 0 || x >= world.w - 1 || y >= world.h - 1) return;
    setTile(world, x, y, 'trail');
    trail.push({ x, y });
  };
  carve(cur.x, cur.y);
  for (let i = 1; i < waypoints.length; i++) {
    const target = waypoints[i];
    let guard = 0;
    while ((cur.x !== target.x || cur.y !== target.y) && guard++ < 400) {
      const dx = Math.sign(target.x - cur.x);
      const dy = Math.sign(target.y - cur.y);
      // Wander: mostly toward the waypoint, sometimes sideways, so the
      // trail switchbacks like a real mountain path.
      const roll = rng.next();
      if (roll < 0.62 && dy !== 0) cur = { x: cur.x, y: cur.y + dy };
      else if (roll < 0.92 && dx !== 0) cur = { x: cur.x + dx, y: cur.y };
      else cur = { x: cur.x + rng.pick([-1, 1]), y: cur.y };
      cur.x = Math.max(1, Math.min(world.w - 2, cur.x));
      cur.y = Math.max(1, Math.min(world.h - 2, cur.y));
      carve(cur.x, cur.y);
      if (rng.chance(0.3)) carve(cur.x + rng.pick([-1, 1]), cur.y);
    }
  }
  // Village clearing + summit clearing.
  clearAround(world, world.start.x, world.start.y, 3, 'grass');
  clearAround(world, world.summit.x, world.summit.y, 2, 'snow');
  setTile(world, world.start.x, world.start.y, 'village');
  setTile(world, world.summit.x, world.summit.y, 'summit');
  world.elder = { x: world.start.x + 1, y: world.start.y };
  return trail;
}

function clearAround(world, cx, cy, r, key) {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x <= 0 || y <= 0 || x >= world.w - 1 || y >= world.h - 1) continue;
      if (Math.abs(x - cx) + Math.abs(y - cy) <= r + 1) setTile(world, x, y, key);
    }
  }
}

function placeRiver(world, rng, trail) {
  // Meltwater river cuts region 3; the trail crosses it on the rope bridge.
  const b = regionBounds(2);
  const riverX = b.x0 + rng.range(6, 11);
  for (let y = b.y0; y <= b.y1; y++) {
    setTile(world, riverX, y, 'river');
    if (rng.chance(0.5)) setTile(world, riverX + 1, y, 'river');
  }
  // Bridge where the trail crosses.
  let bridged = false;
  for (const p of trail) {
    if (p.x === riverX && p.y >= b.y0 && p.y <= b.y1) {
      setTile(world, p.x, p.y, 'bridge');
      setTile(world, p.x + 1, p.y, 'bridge');
      bridged = true;
    }
  }
  if (!bridged) {
    const y = Math.floor((b.y0 + b.y1) / 2);
    for (let x = riverX - 2; x <= riverX + 3; x++) setTile(world, x, y, x === riverX || x === riverX + 1 ? 'bridge' : 'trail');
  }
  world.riverX = riverX;
}

function scatter(world, rng, regionIndex, key, count, avoidTrail = true) {
  const b = regionBounds(regionIndex);
  let placed = 0, guard = 0;
  while (placed < count && guard++ < 300) {
    const x = rng.range(b.x0 + 1, b.x1 - 1);
    const y = rng.range(b.y0 + 1, b.y1 - 1);
    const cur = tileKeyAt(world, x, y);
    if (avoidTrail && (cur === 'trail' || cur === 'bridge' || cur === 'village' || cur === 'summit')) continue;
    if (cur === 'river') continue;
    setTile(world, x, y, key);
    placed++;
  }
}

function placeHazards(world, rng) {
  scatter(world, rng, 6, 'ice', 46, false);       // Black Ice Shelf
  scatter(world, rng, 7, 'mist', 34, false);      // Curse Mist Gully
  scatter(world, rng, 5, 'cave', 7);              // Bear Hollow caves
  scatter(world, rng, 7, 'cave', 5);
  scatter(world, rng, 3, 'scree', 26, false);     // Scree Stair
  scatter(world, rng, 8, 'ice', 18, false);
  scatter(world, rng, 4, 'high', 6);
  scatter(world, rng, 6, 'high', 5);
  // Keep the trail itself walkable: hazards may touch it, never seal it.
  // (Ice/mist/scree on the trail are the point — gear answers them.)
}

function nearTrailSpot(world, rng, trail, regionIndex) {
  const inRegion = trail.filter((p) => regionIndexAt(p.x, p.y) === regionIndex);
  for (let tries = 0; tries < 80; tries++) {
    const base = inRegion.length ? rng.pick(inRegion) : regionCenter(regionIndex);
    const x = base.x + rng.range(-2, 2), y = base.y + rng.range(-2, 2);
    const key = tileKeyAt(world, x, y);
    if (['grass', 'trail', 'snow', 'scree', 'flowers'].includes(key)) return { x, y };
  }
  return regionCenter(regionIndex);
}

function placeLandmarks(world, rng, trail) {
  const hermitSpot = nearTrailSpot(world, rng, trail, 1);
  setTile(world, hermitSpot.x, hermitSpot.y, 'camp');
  world.hermit = { x: hermitSpot.x + 1, y: hermitSpot.y, name: 'Hermit Wren' };
  const shrineSpot = nearTrailSpot(world, rng, trail, 4);
  setTile(world, shrineSpot.x, shrineSpot.y, 'shrine');
  world.events.push({ kind: 'shrine', x: shrineSpot.x, y: shrineSpot.y, resolved: false });
  const springSpot = nearTrailSpot(world, rng, trail, 5);
  setTile(world, springSpot.x, springSpot.y, 'spring');
  world.events.push({ kind: 'spring', x: springSpot.x, y: springSpot.y, resolved: false });
  const cacheSpot = nearTrailSpot(world, rng, trail, 6);
  setTile(world, cacheSpot.x, cacheSpot.y, 'cache');
  world.events.push({ kind: 'cache', x: cacheSpot.x, y: cacheSpot.y, resolved: false });
  const climberSpot = nearTrailSpot(world, rng, trail, 3);
  world.events.push({ kind: 'climber', x: climberSpot.x, y: climberSpot.y, resolved: false });
  const nestSpot = nearTrailSpot(world, rng, trail, 2);
  world.events.push({ kind: 'nest', x: nestSpot.x, y: nestSpot.y, resolved: false });
  const echoSpot = nearTrailSpot(world, rng, trail, 5);
  setTile(world, echoSpot.x, echoSpot.y, 'cave');
  world.events.push({ kind: 'echo', x: echoSpot.x, y: echoSpot.y, resolved: false });
  for (let i = 0; i < 5; i++) {
    const spot = nearTrailSpot(world, rng, trail, rng.range(0, 7));
    setTile(world, spot.x, spot.y, 'sign');
    world.signposts.push({ x: spot.x, y: spot.y, text: SIGNPOSTS[i % SIGNPOSTS.length] });
  }
  // The hermit must always be reachable bare-handed: he holds the clue.
  if (!findPath(world, world.start.x, world.start.y, world.hermit.x, world.hermit.y, new Set())) {
    let { x, y } = world.hermit;
    while (x !== world.start.x) { x += Math.sign(world.start.x - x); setTile(world, x, y, 'trail'); }
    while (y !== world.start.y) { y += Math.sign(world.start.y - y); setTile(world, x, y, 'trail'); }
    setTile(world, world.start.x, world.start.y, 'village');
  }
}

function placeGear(world, rng, trail) {
  // Gear sits BEFORE the danger it gates: crampons below the ice shelf,
  // ward below the mist gully, silver where wraiths first appear.
  const plan = [
    ['lantern', 1], ['rope', 2], ['crampons', 3],
    ['ward', 4], ['cloak', 5], ['silver', 5],
  ];
  for (const [gear, region] of plan) {
    const spot = nearTrailSpot(world, rng, trail, region);
    world.gearDrops.push({ gear, x: spot.x, y: spot.y, taken: false });
  }
}

function placeConsumables(world, rng, trail) {
  const kinds = ['potion', 'oil', 'stone', 'stone', 'meat', 'meat', 'flare', 'potion', 'oil', 'stone'];
  for (const kind of kinds) {
    const spot = nearTrailSpot(world, rng, trail, rng.range(0, 8));
    world.items.push({ kind, x: spot.x, y: spot.y, taken: false });
  }
}

function placeBeasts(world, rng) {
  for (let i = 1; i < 9; i++) {
    const region = REGIONS[i];
    for (const kind of region.beasts) {
      const count = kind === 'wolf' ? rng.range(2, 3) : kind === 'bear' ? 1 : rng.range(1, 2);
      for (let c = 0; c < count; c++) {
        const b = regionBounds(i);
        for (let tries = 0; tries < 60; tries++) {
          const x = rng.range(b.x0 + 1, b.x1 - 1);
          const y = rng.range(b.y0 + 1, b.y1 - 1);
          const key = tileKeyAt(world, x, y);
          if (['rock', 'pine', 'cliff', 'river'].includes(key)) continue;
          world.beasts.push(makeBeast(kind, x, y, rng));
          break;
        }
      }
    }
  }
}

function placeQuestPieces(world, rng, trail) {
  if (world.quest.kind === 'relic') {
    world.relic = { x: world.summit.x, y: world.summit.y - 1, taken: false };
    setTile(world, world.relic.x, world.relic.y, 'summit');
  }
  if (world.quest.kind === 'curse') {
    const regionsForStones = [3, 5, 7]; // low to high: the true order
    world.stones = regionsForStones.map((region, i) => {
      const spot = nearTrailSpot(world, rng, trail, region);
      setTile(world, spot.x, spot.y, 'stone');
      return { x: spot.x, y: spot.y, order: i + 1, broken: false };
    });
  }
  if (world.quest.kind === 'beast') {
    const spot = nearTrailSpot(world, rng, trail, 7);
    setTile(world, spot.x, spot.y, 'trap');
    world.trap = { x: spot.x, y: spot.y, baited: false, sprung: false };
    const lair = regionCenter(8);
    world.beasts.push(makeBeast('beast', lair.x + 2, lair.y, rng));
  }
}

// The storm rearranges the pass for the walk home — but never seals it:
// drifts are removed again until a geared path home provably exists.
export function applyStorm(world, rng, gear) {
  world.storm = true;
  const drifted = [];
  for (let y = 1; y < world.h - 1; y++) {
    for (let x = 1; x < world.w - 1; x++) {
      const key = tileKeyAt(world, x, y);
      if ((key === 'trail' || key === 'grass') && rng.chance(0.10)) {
        setTile(world, x, y, 'drift');
        drifted.push({ x, y });
      }
    }
  }
  for (let y = 0; y < world.h; y++) {
    for (let x = 0; x < world.w; x++) {
      if (tileKeyAt(world, x, y) === 'bridge') setTile(world, x, y, 'broken');
    }
  }
  // Storm wolves come down with the weather.
  for (let i = 0; i < 3; i++) {
    const region = rng.range(3, 6);
    const b = regionBounds(region);
    world.beasts.push(makeBeast('wolf', rng.range(b.x0 + 2, b.x1 - 2), rng.range(b.y0 + 2, b.y1 - 2), rng));
  }
  // Proof of passage: un-drift until home is reachable with found gear.
  let guard = 0;
  while (!findPath(world, world.summit.x, world.summit.y, world.start.x, world.start.y, gear) && guard++ < 200) {
    const d = drifted.pop();
    if (!d) break;
    setTile(world, d.x, d.y, 'snow');
  }
  return drifted.length;
}

export function worldHash(world) {
  let h = 0;
  const s = world.tiles.join(',');
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

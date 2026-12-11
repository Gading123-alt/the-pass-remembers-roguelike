// path.js — A* over the pass with gear-aware costs. Used by beast AI, the
// autopilot, and the worldgen reachability proof that guarantees every
// seed's quest can actually be finished with the gear the seed provides.

import { TILE, tileKeyAt, DIRS } from './tiles.js';

export function stepCost(world, x, y, gear) {
  const key = tileKeyAt(world, x, y);
  const t = TILE[key];
  if (key === 'broken') return gear && gear.has('rope') ? 3 : Infinity;
  if (!t.walk) return Infinity;
  let cost = t.walk;
  if (key === 'ice' && !(gear && gear.has('crampons'))) cost += 3;
  if (key === 'snow' && !(gear && gear.has('cloak'))) cost += 2;
  if (key === 'mist' && !(gear && gear.has('ward'))) cost += 2;
  if (key === 'fire') cost += 6;
  return cost;
}

export function findPath(world, sx, sy, tx, ty, gear, passThroughStone = false) {
  const W = world.w, H = world.h;
  const key = (x, y) => y * W + x;
  const open = [{ x: sx, y: sy, g: 0, f: 0 }];
  const came = new Map();
  const gScore = new Map([[key(sx, sy), 0]]);
  const closed = new Set();
  const heuristic = (x, y) => Math.max(Math.abs(x - tx), Math.abs(y - ty));
  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[best].f) best = i;
    const cur = open.splice(best, 1)[0];
    if (cur.x === tx && cur.y === ty) {
      const path = [{ x: cur.x, y: cur.y }];
      let k = key(cur.x, cur.y);
      while (came.has(k)) {
        const p = came.get(k);
        path.push(p);
        k = key(p.x, p.y);
      }
      return path.reverse();
    }
    if (closed.has(key(cur.x, cur.y))) continue;
    closed.add(key(cur.x, cur.y));
    for (const d of DIRS) {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      let cost = stepCost(world, nx, ny, gear);
      if (passThroughStone && cost === Infinity) cost = 2;
      if (cost === Infinity) continue;
      // No cutting corners through rock.
      if (d.dx && d.dy && !passThroughStone) {
        if (stepCost(world, cur.x + d.dx, cur.y, gear) === Infinity) continue;
        if (stepCost(world, cur.x, cur.y + d.dy, gear) === Infinity) continue;
      }
      const g = cur.g + cost;
      if (g < (gScore.get(key(nx, ny)) ?? Infinity)) {
        gScore.set(key(nx, ny), g);
        came.set(key(nx, ny), { x: cur.x, y: cur.y });
        open.push({ x: nx, y: ny, g, f: g + heuristic(nx, ny) });
      }
    }
  }
  return null;
}

export function reachable(world, sx, sy, tx, ty, gear) {
  return findPath(world, sx, sy, tx, ty, gear) !== null;
}

export function pathLength(world, sx, sy, tx, ty, gear) {
  const path = findPath(world, sx, sy, tx, ty, gear);
  return path ? path.length - 1 : Infinity;
}

// Flood fill of everywhere reachable — the worldgen proof uses it to place
// gear before the danger it gates, never after.
export function flood(world, sx, sy, gear) {
  const seen = new Set([sx + ',' + sy]);
  const queue = [{ x: sx, y: sy }];
  while (queue.length) {
    const cur = queue.shift();
    for (const d of DIRS.slice(0, 4)) {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      const k = nx + ',' + ny;
      if (seen.has(k)) continue;
      if (stepCost(world, nx, ny, gear) === Infinity) continue;
      seen.add(k);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

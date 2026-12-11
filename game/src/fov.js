// fov.js — sight. Recursive shadowcasting over the tile grid; rock, pine
// and cliff block view, wraiths ignore that courtesy. Explored tiles stay
// dimly remembered, so the map reads as a journey you have actually made.

import { tileKeyAt } from './tiles.js';

const BLOCKERS = new Set(['rock', 'pine', 'cliff', 'drift']);

export function blocksSight(world, x, y) {
  return BLOCKERS.has(tileKeyAt(world, x, y));
}

export function computeFov(world, ox, oy, radius) {
  const visible = new Set();
  visible.add(ox + ',' + oy);
  const octants = [
    [1, 0, 0, 1], [0, 1, 1, 0], [0, -1, 1, 0], [-1, 0, 0, 1],
    [-1, 0, 0, -1], [0, -1, -1, 0], [0, 1, -1, 0], [1, 0, 0, -1],
  ];
  for (const [xx, xy, yx, yy] of octants) {
    cast(world, ox, oy, radius, 1, 1.0, 0.0, xx, xy, yx, yy, visible);
  }
  return visible;
}

function cast(world, ox, oy, radius, row, start, end, xx, xy, yx, yy, visible) {
  if (start < end) return;
  let newStart = 0;
  for (let j = row; j <= radius; j++) {
    let blocked = false;
    const dy = -j;
    for (let dx = -j; dx <= 0; dx++) {
      const x = ox + dx * xx + dy * xy;
      const y = oy + dx * yx + dy * yy;
      const lSlope = (dx - 0.5) / (dy + 0.5);
      const rSlope = (dx + 0.5) / (dy - 0.5);
      if (start < rSlope) continue;
      if (end > lSlope) break;
      if (dx * dx + dy * dy <= radius * radius) visible.add(x + ',' + y);
      if (blocked) {
        if (blocksSight(world, x, y)) {
          newStart = rSlope;
          continue;
        }
        blocked = false;
        start = newStart;
      } else if (blocksSight(world, x, y) && j < radius) {
        blocked = true;
        cast(world, ox, oy, radius, j + 1, start, lSlope, xx, xy, yx, yy, visible);
        newStart = rSlope;
      }
    }
    if (blocked) break;
  }
}

export function sightRadius(state) {
  if (state.world.storm) return state.player.gear.has('lantern') ? 9 : 6;
  return 11;
}

export function lineOfSight(world, ax, ay, bx, by) {
  let x = ax, y = ay;
  const dx = Math.abs(bx - ax), dy = Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 200; guard++) {
    if (x === bx && y === by) return true;
    if (!(x === ax && y === ay) && blocksSight(world, x, y)) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return false;
}

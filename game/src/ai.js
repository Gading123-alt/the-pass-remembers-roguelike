// ai.js — beast brains. Each kind asks its tactical question out loud:
// telegraphs are marked on the map a turn early, wolves split to flank,
// cultists hold their range, the raven goes for your pack. Ordinary
// encounters are decisions because the danger is shown before it lands.

import { BEASTS } from './beasts.js';
import { dist, tileKeyAt, DIRS } from './tiles.js';
import { findPath, stepCost } from './path.js';
import { lineOfSight } from './fov.js';
import { hurtPlayer } from './combat.js';
import { wolfStance } from './deeds.js';

export function beastTurn(state, beast) {
  if (beast.state === 'dead' || beast.state === 'driven') return;
  const p = state.player;
  const base = BEASTS[beast.kind];
  const d = dist(beast.x, beast.y, p.x, p.y);
  const sees = d <= 6 && (base.throughStone || lineOfSight(state.world, beast.x, beast.y, p.x, p.y));
  if (state.blindTurns > 0) { wander(state, beast); return; }
  if (beast.state === 'fed') { followAtDistance(state, beast, 3); return; }
  if (beast.kind === 'wolf' && wolfStance(state.ledger) === 'escort' && state.world.storm) {
    beast.state = 'fed';
    followAtDistance(state, beast, 3);
    return;
  }
  if (state.noise && beast.kind !== 'wraith' && dist(beast.x, beast.y, state.noise.x, state.noise.y) <= 8 && !sees) {
    moveToward(state, beast, state.noise.x, state.noise.y);
    return;
  }
  if (beast.state === 'telegraph') return resolveTelegraph(state, beast);
  if (sees) { beast.state = 'hunt'; beast.memory = 6; }
  else if (beast.memory > 0) beast.memory--;
  else if (beast.state === 'hunt') beast.state = 'idle';
  if (beast.state !== 'hunt') { wander(state, beast); return; }

  switch (base.ai) {
    case 'flank': return wolfTurn(state, beast, d);
    case 'charge': return goatTurn(state, beast, d);
    case 'pounce': return lynxTurn(state, beast, d);
    case 'phase': return wraithTurn(state, beast, d);
    case 'keepDistance': return cultistTurn(state, beast, d);
    case 'shove': return bearTurn(state, beast, d);
    case 'steal': return ravenTurn(state, beast, d);
    case 'boss': return bossTurn(state, beast, d);
    default: return chase(state, beast, d);
  }
}

function occupied(state, x, y, self) {
  if (state.player.x === x && state.player.y === y) return true;
  return state.world.beasts.some((b) => b !== self && b.state !== 'dead' && b.x === x && b.y === y);
}

function tryStep(state, beast, nx, ny) {
  if (occupied(state, nx, ny, beast)) return false;
  const cost = stepCost(state.world, nx, ny, null);
  if (cost === Infinity && !BEASTS[beast.kind].throughStone) return false;
  if (tileKeyAt(state.world, nx, ny) === 'fire') return false; // fire lines work
  beast.x = nx; beast.y = ny;
  return true;
}

function moveToward(state, beast, tx, ty) {
  const path = findPath(state.world, beast.x, beast.y, tx, ty, null, !!BEASTS[beast.kind].throughStone);
  if (path && path.length > 1) tryStep(state, beast, path[1].x, path[1].y);
}

function wander(state, beast) {
  if (state.rng.chance(0.4)) return;
  const d = state.rng.pick(DIRS.slice(0, 4));
  tryStep(state, beast, beast.x + d.dx, beast.y + d.dy);
}

function followAtDistance(state, beast, keep) {
  const p = state.player;
  const d = dist(beast.x, beast.y, p.x, p.y);
  if (d > keep + 1) moveToward(state, beast, p.x, p.y);
  else if (d < keep) {
    const dx = Math.sign(beast.x - p.x), dy = Math.sign(beast.y - p.y);
    tryStep(state, beast, beast.x + dx, beast.y + dy);
  }
}

function adjacentAttack(state, beast, d) {
  if (d > 1) return false;
  const base = BEASTS[beast.kind];
  hurtPlayer(state, base.dmg, beast.kind, 'The ' + base.name);
  return true;
}

function chase(state, beast, d) {
  if (adjacentAttack(state, beast, d)) return;
  moveToward(state, beast, state.player.x, state.player.y);
}

function wolfTurn(state, beast, d) {
  const p = state.player;
  if (p.gear.has('cloak') && state.rng.chance(0.35)) {
    state.log.push('The wolf smells kin on your cloak and hesitates.');
    return;
  }
  if (adjacentAttack(state, beast, d)) return;
  // Flank: aim for the tile opposite the nearest packmate.
  const pack = state.world.beasts.filter((b) => b.kind === 'wolf' && b !== beast && b.state === 'hunt');
  let tx = p.x, ty = p.y;
  if (pack.length) {
    const mate = pack[0];
    tx = p.x + Math.sign(p.x - mate.x);
    ty = p.y + Math.sign(p.y - mate.y);
  }
  moveToward(state, beast, tx, ty);
}

function goatTurn(state, beast, d) {
  const p = state.player;
  const aligned = beast.x === p.x || beast.y === p.y;
  if (aligned && d >= 2 && d <= 5) {
    beast.state = 'telegraph';
    beast.telegraph = { kind: 'charge', dx: Math.sign(p.x - beast.x), dy: Math.sign(p.y - beast.y), x: p.x, y: p.y };
    state.log.push('The goat paws the scree, lining up its charge along the marked line — sidestep!');
    return;
  }
  chase(state, beast, d);
}

function lynxTurn(state, beast, d) {
  const p = state.player;
  if (d >= 2 && d <= 3) {
    beast.state = 'telegraph';
    beast.telegraph = { kind: 'pounce', x: p.x, y: p.y };
    state.log.push('The lynx crouches flat. Its pounce will land on the marked tile — move!');
    return;
  }
  chase(state, beast, d);
}

function resolveTelegraph(state, beast) {
  const t = beast.telegraph;
  beast.telegraph = null;
  beast.state = 'hunt';
  const p = state.player;
  if (t.kind === 'pounce') {
    beast.x = t.x; beast.y = t.y;
    if (p.x === t.x && p.y === t.y) {
      hurtPlayer(state, BEASTS.lynx.dmg, 'lynx', 'The lynx lands on you');
    } else {
      state.log.push('The lynx pounces onto empty snow where you stood.');
      state.fx.push({ kind: 'burst', x: t.x, y: t.y, color: '#f0c98a' });
    }
    return;
  }
  if (t.kind === 'charge') {
    let x = beast.x, y = beast.y;
    for (let step = 0; step < 6; step++) {
      const nx = x + t.dx, ny = y + t.dy;
      if (nx === p.x && ny === p.y) {
        hurtPlayer(state, BEASTS.goat.dmg, 'goat', 'The goat\u2019s charge connects');
        beast.x = x; beast.y = y;
        return;
      }
      if (stepCost(state.world, nx, ny, null) === Infinity) {
        beast.x = x; beast.y = y;
        beast.hp -= 2;
        state.log.push('The goat charges the mountain instead. The mountain wins (-2 to the goat).');
        if (beast.hp <= 0) { beast.state = 'dead'; state.kills++; }
        return;
      }
      x = nx; y = ny;
    }
    beast.x = x; beast.y = y;
    state.log.push('The goat thunders past you, horns full of weather.');
  }
}

function wraithTurn(state, beast, d) {
  const p = state.player;
  if (p.gear.has('lantern') && state.turn % 2 === 0) {
    if (!state.log[state.log.length - 1]?.includes('Lantern light holds')) {
      state.log.push('Lantern light holds the wraith at bay this turn.');
    }
    return;
  }
  if (adjacentAttack(state, beast, d)) return;
  moveToward(state, beast, p.x, p.y); // through stone, courtesy of path.js
}

function cultistTurn(state, beast, d) {
  const p = state.player;
  if (d <= 4 && lineOfSight(state.world, beast.x, beast.y, p.x, p.y)) {
    if (d < 3) {
      const dx = Math.sign(beast.x - p.x), dy = Math.sign(beast.y - p.y);
      tryStep(state, beast, beast.x + dx, beast.y + dy);
      state.log.push('The cultist backs away, keeping the bell between you.');
      return;
    }
    if (state.turn % 2 === 0) {
      state.log.push('The cultist winds up another throw — close the gap now.');
      return;
    }
    hurtPlayer(state, BEASTS.cultist.dmg, 'cultist', 'Bell-metal rings off your pack');
    state.fx.push({ kind: 'burst', x: p.x, y: p.y, color: '#e08ab0' });
    return;
  }
  moveToward(state, beast, p.x, p.y);
}

function bearTurn(state, beast, d) {
  const p = state.player;
  if (d <= 1) {
    hurtPlayer(state, BEASTS.bear.dmg, 'bear', 'The hollow bear swats you');
    const dx = Math.sign(p.x - beast.x), dy = Math.sign(p.y - beast.y);
    for (let i = 0; i < BEASTS.bear.knockback; i++) {
      const nx = p.x + dx, ny = p.y + dy;
      const key = tileKeyAt(state.world, nx, ny);
      if (key === 'river') {
        p.x = nx; p.y = ny;
        hurtPlayer(state, 3, 'fall', 'You land in the meltwater');
        state.log.push('The river takes its cut and spits you out downstream.');
        break;
      }
      if (stepCost(state.world, nx, ny, p.gear) === Infinity) {
        hurtPlayer(state, 2, 'fall', 'You slam into the rock');
        break;
      }
      p.x = nx; p.y = ny;
    }
    state.log.push('The bear shoves you back — mind what is behind you.');
    return;
  }
  moveToward(state, beast, p.x, p.y);
}

function ravenTurn(state, beast, d) {
  const p = state.player;
  if (beast.state === 'flee') {
    moveToward(state, beast, beast.homeX ?? beast.x, beast.homeY ?? beast.y);
    return;
  }
  if (d <= 1) {
    const small = ['stone', 'meat', 'flare'].filter((k) => (p.items[k] || 0) > 0);
    if (small.length) {
      const stolen = state.rng.pick(small);
      p.items[stolen]--;
      beast.state = 'flee';
      state.log.push('The raven snatches your ' + stolen + ' and flaps for its nest!');
    } else {
      hurtPlayer(state, 1, 'raven', 'The raven pecks');
    }
    return;
  }
  moveToward(state, beast, p.x, p.y);
  moveToward(state, beast, p.x, p.y); // ravens are fast: two steps
}

function bossTurn(state, beast, d) {
  const p = state.player;
  const trap = state.world.trap;
  if (trap && trap.baited && !trap.sprung && dist(beast.x, beast.y, trap.x, trap.y) <= 6) {
    moveToward(state, beast, trap.x, trap.y);
    if (beast.x === trap.x && beast.y === trap.y) {
      trap.sprung = true;
      beast.state = 'driven';
      state.log.push('SNAP. The old trap takes the Pale Beast by the leg; it tears free and flees beyond the summit!');
    }
    return;
  }
  if (d <= 1) {
    hurtPlayer(state, BEASTS.beast.dmg, 'beast', 'The Pale Beast');
    return;
  }
  if (d === 3 && (beast.x === p.x || beast.y === p.y) && state.rng.chance(0.6)) {
    beast.state = 'telegraph';
    beast.telegraph = { kind: 'charge', dx: Math.sign(p.x - beast.x), dy: Math.sign(p.y - beast.y), x: p.x, y: p.y };
    state.log.push('The Pale Beast lowers its head along the marked line — sidestep or burn oil!');
    return;
  }
  moveToward(state, beast, p.x, p.y);
}

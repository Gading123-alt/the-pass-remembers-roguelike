// actions.js — everything the adventurer can do, and the choices bar that
// names the options in the current encounter. The bar is the game's thesis
// made visible: an ordinary fight always offers more than "hit it".

import { canStep, tileKeyAt, dist, DIRS } from './tiles.js';
import { GEAR, CONSUMABLES } from './gear.js';
import { BEASTS } from './beasts.js';
import { strikeBeast, healPlayer } from './combat.js';
import { beastTurn } from './ai.js';
import { checkQuestDone, checkWin, environmentTick, weatherTick, recordDeed } from './state.js';
import { hermitReaction, has } from './deeds.js';
import { HERMIT_SAYINGS } from './lore.js';
import { eventAt } from './events.js';
import { regionAt } from './regions.js';

export function beastAt(state, x, y) {
  return state.world.beasts.find((b) => b.state !== 'dead' && b.state !== 'driven' && b.x === x && b.y === y) || null;
}

export function act(state, action) {
  if (state.phase !== 'play') return state;
  state.fx = []; // feel layer absorbed last turn's effects already
  let spent = false;
  if (action.type === 'move') spent = doMove(state, action.dx, action.dy);
  else if (action.type === 'wait') { state.log.push('You wait, watching the weather decide.'); spent = true; }
  else if (action.type === 'item') spent = useItem(state, action.kind);
  else if (action.type === 'interact') spent = interact(state);
  else if (action.type === 'eventChoice') spent = resolveEvent(state, action.index);
  if (!spent) return state;
  state.turn++;
  for (const beast of state.world.beasts) {
    if (state.phase !== 'play') break;
    beastTurn(state, beast);
  }
  environmentTick(state);
  weatherTick(state);
  checkQuestDone(state);
  checkWin(state);
  if (state.log.length > 60) state.log = state.log.slice(-60);
  return state;
}

function doMove(state, dx, dy) {
  const p = state.player;
  const nx = p.x + dx, ny = p.y + dy;
  const beast = beastAt(state, nx, ny);
  if (beast) {
    strikeBeast(state, beast);
    return true;
  }
  const step = canStep(state.world, nx, ny, p.gear);
  if (!step.ok) {
    state.log.push(step.reason);
    return false;
  }
  p.x = nx; p.y = ny;
  const key = tileKeyAt(state.world, nx, ny);
  if (step.slide) {
    const sx = nx + dx, sy = ny + dy;
    if (canStep(state.world, sx, sy, p.gear).ok && !beastAt(state, sx, sy)) {
      p.x = sx; p.y = sy;
      state.log.push('Black ice slides you a tile further — crampons would stop this.');
    } else {
      state.log.push('You skid on black ice and catch yourself. Crampons, next time.');
    }
  }
  if (key === 'scree') state.log.push('Scree rattles underfoot. Everything on the slope heard that.');
  if (key === 'mist' && !p.gear.has('ward')) state.log.push('Curse mist drinks your warmth. A ward charm would turn it aside.');
  if (key === 'cave' && !p.gear.has('lantern')) state.log.push('Dark cave, no lantern: you feel your way by memory and bruises.');
  pickupHere(state);
  const ev = eventAt(state.world, p.x, p.y);
  if (ev) state.pendingEvent = ev;
  return true;
}

function pickupHere(state) {
  const p = state.player;
  for (const drop of state.world.gearDrops) {
    if (!drop.taken && drop.x === p.x && drop.y === p.y) {
      drop.taken = true;
      p.gear.add(drop.gear);
      const g = GEAR[drop.gear];
      state.log.push('GEAR FOUND: ' + g.name + ' — ' + g.desc + ' (gates: ' + g.gates + ')');
      state.fx.push({ kind: 'burst', x: p.x, y: p.y, color: g.fg });
    }
  }
  for (const item of state.world.items) {
    if (!item.taken && item.x === p.x && item.y === p.y) {
      item.taken = true;
      p.items[item.kind] = (p.items[item.kind] || 0) + 1;
      state.log.push('Picked up: ' + CONSUMABLES[item.kind].name + '.');
    }
  }
  const relic = state.world.relic;
  if (relic && !relic.taken && dist(p.x, p.y, relic.x, relic.y) <= 1 && state.world.quest.kind === 'relic') {
    // Taking the relic is an interact, so the moment is chosen, not stumbled into.
  }
}

export function useItem(state, kind) {
  const p = state.player;
  if ((p.items[kind] || 0) <= 0) { state.log.push('No ' + CONSUMABLES[kind].name + ' left.'); return false; }
  const nearest = nearestBeast(state, 6);
  if (kind === 'potion') {
    p.items.potion--;
    healPlayer(state, 12, 'Ember potion burns pleasantly');
    p.warmth = 100;
    return true;
  }
  if (kind === 'flare') {
    p.items.flare--;
    state.blindTurns = 2;
    state.log.push('Signal flare! Everything watching is blind for 2 turns. Run or reposition.');
    state.fx.push({ kind: 'burst', x: p.x, y: p.y, color: '#ffe28a' });
    return true;
  }
  if (kind === 'stone') {
    p.items.stone--;
    const tx = nearest ? nearest.x + state.rng.pick([-3, 3]) : p.x + 4;
    const ty = nearest ? nearest.y + state.rng.pick([-2, 2]) : p.y;
    state.noise = { x: tx, y: ty, turns: 3 };
    state.log.push('Stone clatters away in the dark. Heads turn toward the wrong place.');
    return true;
  }
  if (kind === 'oil') {
    p.items.oil--;
    const dir = nearest
      ? { dx: Math.sign(nearest.x - p.x), dy: Math.sign(nearest.y - p.y) }
      : { dx: 1, dy: 0 };
    let laid = 0;
    for (let i = 1; i <= 3; i++) {
      const x = p.x + dir.dx * i, y = p.y + dir.dy * i;
      const key = tileKeyAt(state.world, x, y);
      if (['rock', 'pine', 'cliff', 'river', 'bridge'].includes(key)) break;
      state.fires.push({ x, y, turns: 3, was: key });
      state.world.tiles[y * state.world.w + x] = 'fire';
      laid++;
    }
    state.log.push('Ember oil blooms into a line of fire (' + laid + ' tiles, 3 turns). Beasts will not cross it.');
    return true;
  }
  if (kind === 'meat') {
    const wolf = state.world.beasts.find((b) => b.kind === 'wolf' && b.state !== 'dead' && dist(b.x, b.y, p.x, p.y) <= 3);
    const trap = state.world.trap;
    if (trap && !trap.baited && dist(p.x, p.y, trap.x, trap.y) <= 1) {
      p.items.meat--;
      trap.baited = true;
      recordDeed(state, 'baitedTrap');
      state.log.push('You bait the old trap with dried meat. Now the Pale Beast must choose.');
      return true;
    }
    if (wolf) {
      p.items.meat--;
      wolf.state = 'fed';
      recordDeed(state, 'fedWolf');
      state.log.push('You offer dried meat. The wolf eats, considers you, and decides you are pack-adjacent. THE PASS REMEMBERS.');
      for (const b of state.world.beasts) {
        if (b.kind === 'wolf' && b.state === 'hunt' && dist(b.x, b.y, p.x, p.y) <= 6) b.state = 'idle';
      }
      return true;
    }
    state.log.push('No wolf close enough to feed, no trap underfoot to bait.');
    return false;
  }
  return false;
}

export function nearestBeast(state, range) {
  const p = state.player;
  let best = null, bestD = Infinity;
  for (const b of state.world.beasts) {
    if (b.state === 'dead' || b.state === 'driven' || b.state === 'fed') continue;
    const d = dist(b.x, b.y, p.x, p.y);
    if (d <= range && d < bestD) { best = b; bestD = d; }
  }
  return best;
}

export function interact(state) {
  const p = state.player;
  const world = state.world;
  if (world.hermit && dist(p.x, p.y, world.hermit.x, world.hermit.y) <= 2) {
    state.log.push(hermitReaction(state.ledger));
    if (!state.clueKnown) {
      state.clueKnown = true;
      state.talkedHermit = true;
      state.log.push('Hermit Wren: “The true clue, then: ' + world.quest.clue + '”');
      state.log.push(state.rng.pick(HERMIT_SAYINGS));
    } else {
      state.log.push('Hermit Wren: “' + world.quest.clue + '”');
    }
    healPlayer(state, 4, 'Hermit tea and a fire');
    p.warmth = 100;
    return true;
  }
  const sign = world.signposts.find((s) => dist(p.x, p.y, s.x, s.y) <= 1);
  if (sign) {
    state.log.push('Signpost: ' + sign.text);
    state.log.push(world.quest.rumour);
    return true;
  }
  if (world.relic && !world.relic.taken && dist(p.x, p.y, world.relic.x, world.relic.y) <= 1) {
    world.relic.taken = true;
    p.carryingRelic = true;
    state.log.push('You lift the SUN RELIC. It glows like a held sunrise. Wraiths will see it. Get home.');
    return true;
  }
  const stone = world.stones.find((s) => !s.broken && dist(p.x, p.y, s.x, s.y) <= 1);
  if (stone) {
    const expected = p.stonesBroken + 1;
    stone.broken = true;
    state.world.tiles[stone.y * world.w + stone.x] = 'bones';
    if (stone.order === expected) {
      p.stonesBroken++;
      recordDeed(state, 'brokeStoneRight');
      state.log.push('Curse stone ' + stone.order + ' breaks in the true order (' + p.stonesBroken + '/3). A bell somewhere stops.');
    } else {
      recordDeed(state, 'brokeStoneWrong');
      state.log.push('WRONG ORDER. The mist wakes angry and the stone re-knits itself in the dark.');
      stone.broken = false;
      state.world.tiles[stone.y * world.w + stone.x] = 'stone';
      p.warmth = Math.max(0, p.warmth - 25);
    }
    return true;
  }
  const ev = eventAt(world, p.x, p.y);
  if (ev) { state.pendingEvent = ev; return true; }
  state.log.push('Nothing here answers. (E interacts: hermit, signposts, relic, curse stones, events.)');
  return false;
}

export function resolveEvent(state, index) {
  const ev = state.pendingEvent;
  if (!ev) return false;
  state.pendingEvent = null;
  ev.resolved = true;
  const p = state.player;
  if (ev.kind === 'climber') {
    if (index === 0) {
      recordDeed(state, 'helpedClimber');
      state.log.push('You lever the pine off Tomas and carry him, swearing softly, to the hermit. It costs hours and warmth. THE PASS REMEMBERS.');
      p.warmth = Math.max(10, p.warmth - 30);
      healPlayer(state, 2, 'Hermit gratitude, in tea form');
    } else if (index === 1) {
      state.log.push('You splint Tomas\u2019s leg, leave meat and a flare, and mark the trail. “Someone will come,” you say, hoping it is true.');
      if (p.items.meat > 0) p.items.meat--;
    } else {
      recordDeed(state, 'leftClimber');
      state.log.push('You walk on. The calling follows you further than sound should. THE PASS REMEMBERS.');
    }
    return true;
  }
  if (ev.kind === 'cache') {
    if (index === 0) {
      recordDeed(state, 'stoleCache');
      p.items.potion += 2; p.items.meat += 2; p.items.oil += 1;
      state.log.push('You empty the frozen cache: 2 potions, 2 meat, 1 oil. Someone meant to return for these.');
    } else if (index === 1) {
      recordDeed(state, 'sharedCache');
      p.items.potion += 1; p.items.meat += 1;
      state.log.push('Half for you, half for the next climber, and a note scratched in the ice: “Half left. Pass it on.”');
    } else state.log.push('You leave the cache sealed for whoever needs it more.');
    return true;
  }
  if (ev.kind === 'shrine') {
    if (index === 0) {
      recordDeed(state, 'offeredShrine');
      p.warmth = 100;
      healPlayer(state, 3, 'The shrine bell rings once, kindly');
      state.log.push('You leave an offering. The warning bell stays silent, which here is a blessing.');
    } else if (index === 1) {
      recordDeed(state, 'robbedShrine');
      p.items.flare += 1;
      state.log.push('You take the shrine coins. They are warm. Coins should not be warm. THE PASS REMEMBERS.');
    } else state.log.push('A hundred names. Space left politely at the end. You do not add yours. Yet.');
    return true;
  }
  if (ev.kind === 'spring') {
    if (index === 0) {
      healPlayer(state, 10, 'Hot spring soak');
      p.warmth = 100;
      state.log.push('Steam, sulphur, and ten minutes of not dying. The mountain allows it.');
    } else {
      p.items.potion += 1;
      state.log.push('You fill a flask with spring water. It counts as a potion, roughly.');
    }
    return true;
  }
  if (ev.kind === 'nest') {
    if (index === 0) {
      p.items.flare += 1; p.items.stone += 2;
      state.log.push('Buckles, a silver spoon, a flare, and two good stones. The ravens file a complaint, loudly.');
      const raven = state.world.beasts.find((b) => b.kind === 'raven' && b.state !== 'dead');
      if (raven) raven.state = 'hunt';
    } else state.log.push('The ravens keep their treasury. They seem almost grateful. Almost.');
    return true;
  }
  if (ev.kind === 'echo') {
    if (index === 0) {
      state.log.push('You call “' + state.world.quest.title + '” into the cave. It answers with the true clue, in your own voice: ' + state.world.quest.clue);
      state.clueKnown = true;
    } else state.log.push('You back away. The cave keeps your breathing a moment longer, then returns it.');
    return true;
  }
  return true;
}

// The choices bar: what this exact encounter offers, in plain words.
export function choicesFor(state) {
  const p = state.player;
  const choices = [];
  const threat = nearestBeast(state, 6);
  if (state.pendingEvent) return choices;
  if (threat) {
    const base = BEASTS[threat.kind];
    const d = dist(threat.x, threat.y, p.x, p.y);
    choices.push('Move into the ' + base.name + ' to strike' + (tileKeyAt(state.world, p.x, p.y) === 'high' ? ' (high ground +1)' : ''));
    if (threat.state === 'telegraph') choices.push('SIDESTEP the marked ' + threat.telegraph.kind + ' line');
    if (threat.kind === 'wolf' && p.items.meat > 0) choices.push('[5] Offer meat — break the pack, earn the escort');
    if (p.items.stone > 0) choices.push('[3] Throw stone — noise pulls it the wrong way');
    if (p.items.oil > 0) choices.push('[4] Ember oil — a fire line it will not cross');
    if (p.items.flare > 0) choices.push('[6] Flare — blind it and reposition');
    if (threat.kind === 'wraith' && !p.gear.has('silver')) choices.push('No silver: your blade passes through — flee or burn oil');
    if (threat.kind === 'bear') choices.push('Mind your back: the bear shoves 2 tiles');
    if (d > 1) choices.push('Or simply walk away — ' + base.tell);
  } else {
    const region = regionAt(p.x, p.y);
    choices.push('Region ' + region.n + '/9 ' + region.name + ' (' + region.altitude + ' m) — ' + region.note);
    if (!state.clueKnown) choices.push('Find Hermit Wren in Pine Hollow (region 2) for the true clue [E]');
    if (state.questDone) choices.push('Quest done. Get home to the village — the storm is collecting.');
  }
  return choices.slice(0, 5);
}

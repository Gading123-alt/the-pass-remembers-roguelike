// combat.js — bump combat with position in it. High ground, ice, fire
// lines and silver all change the arithmetic, and every hit is reported in
// plain words so the log teaches the system while it hurts you.

import { BEASTS } from './beasts.js';
import { tileKeyAt } from './tiles.js';
import { record } from './deeds.js';

export function playerDamage(state, beast) {
  const p = state.player;
  let dmg = 3 + state.rng.int(3); // 3-5: a climber with a blade is dangerous
  const notes = [];
  if (tileKeyAt(state.world, p.x, p.y) === 'high') { dmg += 1; notes.push('high ground +1'); }
  if (p.gear.has('silver')) {
    if (beast.kind === 'wraith' || beast.kind === 'beast') { dmg += 3; notes.push('silver bites deep'); }
    else { dmg += 1; notes.push('silver edge'); }
  }
  if (beast.kind === 'wraith' && !p.gear.has('silver')) {
    return { dmg: 0, notes: ['your blade passes through the wraith — only silver bites'] };
  }
  return { dmg, notes };
}

export function strikeBeast(state, beast, source = 'blade') {
  const { dmg, notes } = playerDamage(state, beast);
  if (dmg === 0) {
    state.log.push(notes[0] + '.');
    state.fx.push({ kind: 'float', x: beast.x, y: beast.y, text: 'through!', color: '#c09aff' });
    return { killed: false, dmg: 0 };
  }
  beast.hp -= dmg;
  beast.state = 'hunt';
  beast.memory = 6;
  state.fx.push({ kind: 'float', x: beast.x, y: beast.y, text: '-' + dmg, color: '#ffd977' });
  state.fx.push({ kind: 'burst', x: beast.x, y: beast.y, color: BEASTS[beast.kind].fg });
  const name = BEASTS[beast.kind].name;
  if (beast.kind === 'beast') {
    state.player.beastWounds += 1;
    record(state.ledger, 'woundedBeast', state.turn);
    state.log.push('You wound the Pale Beast (' + state.player.beastWounds + '/3 wounds to drive it out)' +
      (notes.length ? ' — ' + notes.join(', ') : '') + '.');
    if (state.player.beastWounds >= 3 && beast.hp > 0) {
      beast.state = 'driven';
      state.log.push('The Pale Beast breaks and flees beyond the summit! The pass is yours — now get home.');
    }
  } else {
    state.log.push('You hit the ' + name + ' for ' + dmg + (notes.length ? ' (' + notes.join(', ') + ')' : '') + '.');
  }
  if (beast.hp <= 0) {
    beast.state = 'dead';
    state.kills += 1;
    state.log.push('The ' + name + ' goes down. The pass writes it in the ledger.');
    if (beast.kind === 'goat') state.log.push('(A spared goat would have been remembered kinder.)');
    return { killed: true, dmg };
  }
  return { killed: false, dmg };
}

export function hurtPlayer(state, amount, cause, sourceName) {
  const p = state.player;
  if (p.gear.has('cloak') && cause === 'cold') amount = Math.max(0, amount - 1);
  p.hp -= amount;
  state.fx.push({ kind: 'float', x: p.x, y: p.y, text: '-' + amount, color: '#ff7a6a' });
  state.fx.push({ kind: 'shake', power: Math.min(6, amount + 2) });
  state.lastHurtBy = cause;
  if (sourceName) state.log.push(sourceName + ' hits you for ' + amount + '.');
  if (p.hp <= 0) {
    p.hp = 0;
    state.phase = 'dead';
    state.deathCause = cause;
  }
  return amount;
}

export function healPlayer(state, amount, why) {
  const p = state.player;
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + amount);
  if (p.hp > before) state.log.push(why + ' (+' + (p.hp - before) + ' health).');
  return p.hp - before;
}

// deeds.js — THE PASS REMEMBERS. Every notable thing you do is written
// into the run's ledger; the hermit, Elder Mara, the wolves and the final
// report all read from it. Kindness and theft both compound: fed wolves
// escort you in the storm, a robbed shrine means the mist knows your name.

import { DEED_LINES } from './lore.js';

export function makeLedger() {
  return { deeds: [], counts: {} };
}

export function record(ledger, deed, turn) {
  ledger.deeds.push({ deed, turn });
  ledger.counts[deed] = (ledger.counts[deed] || 0) + 1;
}

export function has(ledger, deed) {
  return (ledger.counts[deed] || 0) > 0;
}

export function deedRibbon(ledger) {
  const unique = [...new Set(ledger.deeds.map((d) => d.deed))];
  if (!unique.length) return 'THE PASS REMEMBERS: nothing yet. It is watching.';
  return 'THE PASS REMEMBERS: ' + unique.map((d) => DEED_LINES[d] || d).join(' · ');
}

export function hermitReaction(ledger) {
  if (has(ledger, 'robbedShrine')) return 'Hermit: “The shrine coins sing in your pack. I can hear them. So can the mist.”';
  if (has(ledger, 'helpedClimber')) return 'Hermit: “You carried young Tomas down. The pass owes you a kindness. It pays.”';
  if (has(ledger, 'leftClimber')) return 'Hermit: “A voice on the scree, then no voice. We both heard it.”';
  if (has(ledger, 'fedWolf')) return 'Hermit: “The wolves walk softer near you now. They keep accounts, same as me.”';
  if (has(ledger, 'offeredShrine')) return 'Hermit: “An offering left, a warning earned. Fair trade, climber.”';
  return 'Hermit: “New boots. The pass will learn your name soon enough.”';
}

export function elderReaction(ledger, outcome) {
  if (outcome === 'win' && has(ledger, 'helpedClimber')) {
    return 'Elder Mara: “Quest done AND Tomas home. Your name goes on the board in ink.”';
  }
  if (outcome === 'win' && has(ledger, 'robbedShrine')) {
    return 'Elder Mara: “Quest done. Shrine coins too, I see. The board keeps both columns.”';
  }
  if (outcome === 'win') return 'Elder Mara: “You came back. The pass let you. That is not nothing.”';
  return 'Elder Mara: “We kept your name on the board. In pencil, mind.”';
}

// Mechanical consequences, applied by state.js:
export function wolfStance(ledger) {
  if (has(ledger, 'fedWolf')) return 'escort'; // wolves guard you in the storm
  return 'hunt';
}

export function mistPrice(ledger) {
  return has(ledger, 'robbedShrine') ? 2 : 1; // warmth drain multiplier in mist
}

export function deedCount(ledger) {
  return ledger.deeds.length;
}

export function scoreBonus(ledger) {
  let s = 0;
  if (has(ledger, 'helpedClimber')) s += 150;
  if (has(ledger, 'fedWolf')) s += 60;
  if (has(ledger, 'offeredShrine')) s += 40;
  if (has(ledger, 'sharedCache')) s += 50;
  if (has(ledger, 'baitedTrap')) s += 80;
  if (has(ledger, 'robbedShrine')) s -= 80;
  if (has(ledger, 'leftClimber')) s -= 120;
  if (has(ledger, 'stoleCache')) s -= 30;
  return s;
}

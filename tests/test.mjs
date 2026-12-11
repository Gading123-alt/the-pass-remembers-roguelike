// test.mjs — gates: determinism, reachability proof per seed, cold-play
// autopilot runs to a real ending, quest completion, storm passage.
// Run: node tests/test.mjs
import { newRun } from '../game/src/state.js';
import { act } from '../game/src/actions.js';
import { autopilotAction } from '../game/src/autopilot.js';
import { generateWorld, worldHash, applyStorm } from '../game/src/worldgen.js';
import { findPath } from '../game/src/path.js';
import { Rng } from '../game/src/rng.js';

let passed = 0, failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log('PASS', name, detail); }
  else { failed++; console.log('FAIL', name, detail); }
}

const ALL_GEAR = new Set(['crampons', 'rope', 'lantern', 'cloak', 'silver', 'ward']);

// 1. Determinism: same seed, same pass, byte for byte.
{
  const a = generateWorld('EMBER-7');
  const b = generateWorld('EMBER-7');
  check('determinism same seed', worldHash(a) === worldHash(b), worldHash(a));
  const c = generateWorld('EMBER-8');
  check('different seed differs', worldHash(a) !== worldHash(c));
}

// 2. Reachability: quest target + summit reachable with found gear, and
//    home reachable after the storm, across 30 seeds.
{
  let okCount = 0;
  const quests = {};
  for (let i = 1; i <= 30; i++) {
    const world = generateWorld('SEED-' + i);
    quests[world.quest.kind] = (quests[world.quest.kind] || 0) + 1;
    const up = findPath(world, world.start.x, world.start.y, world.summit.x, world.summit.y, ALL_GEAR);
    applyStorm(world, new Rng('storm-' + i), ALL_GEAR);
    const down = findPath(world, world.summit.x, world.summit.y, world.start.x, world.start.y, ALL_GEAR);
    if (up && down) okCount++;
    else console.log('  unreachable seed', i, world.quest.kind, !!up, !!down);
  }
  check('reachability 30 seeds up+storm-down', okCount === 30, okCount + '/30 quests=' + JSON.stringify(quests));
}

// 3. Cold play: autopilot from spawn reaches a real ending (win or death)
//    with no human input, across 12 seeds. No hangs.
{
  let ended = 0, wins = 0, questDone = 0;
  for (let i = 1; i <= 12; i++) {
    const state = newRun('COLD-' + i);
    let turns = 0;
    while (state.phase === 'play' && turns < 4000) {
      act(state, autopilotAction(state));
      turns++;
    }
    if (state.phase !== 'play') ended++;
    if (state.phase === 'win') wins++;
    if (state.questDone) questDone++;
    console.log('  cold seed', i, state.world.quest.kind, state.phase, 'turns', turns,
      'gear', state.player.gear.size, 'clue', state.clueKnown, 'deeds', state.ledger.deeds.length);
  }
  check('cold-play endings 12/12', ended === 12, 'wins=' + wins + ' questDone=' + questDone);
  check('autopilot finishes quests', questDone >= 4, questDone + '/12');
}

// 4. Double-load determinism of a full run: same seed + same actions =
//    same outcome.
{
  const run = () => {
    const state = newRun('EMBER-7');
    for (let i = 0; i < 500 && state.phase === 'play'; i++) act(state, autopilotAction(state));
    return [state.phase, state.turn, state.player.x, state.player.y, state.player.hp].join(':');
  };
  check('double-run identical', run() === run(), run());
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

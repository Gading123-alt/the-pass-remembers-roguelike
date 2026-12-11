// main.js — boot. Title screen with seed entry, the run loop, sound on
// first key, demo autopilot (?auto=1), and screenshot staging (?shot=).

import { newRun } from './state.js';
import { act } from './actions.js';
import { render, renderTitle, VIEW_W, VIEW_H } from './render.js';
import { Feel } from './feel.js';
import { attachInput, keyToAction } from './input.js';
import { initAudio, toggleMute, setStorm, sfx } from './audio.js';
import { stageShot } from './shots.js';
import { autopilotAction } from './autopilot.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const feel = new Feel();
const params = new URLSearchParams(location.search);

let screen = 'title';
let seedText = (params.get('seed') || 'EMBER-7').toUpperCase();
let state = null;
let lastLogLength = 0;

if (params.get('shot')) {
  state = stageShot(params.get('shot'), seedText);
  screen = 'play';
  // Reveal the whole pass in staged shots so the nine regions read at once.
  for (let y = 0; y < state.world.h; y++) {
    for (let x = 0; x < state.world.w; x++) state.explored.add(x + ',' + y);
  }
  feel.absorb(state.fx);
} else if (params.get('auto')) {
  state = newRun(seedText);
  screen = 'play';
  setInterval(() => {
    if (state.phase === 'play') doAction(autopilotAction(state));
  }, 220);
}

function doAction(action) {
  if (!action || !state) return;
  const before = {
    hp: state.player.hp, gear: state.player.gear.size,
    questDone: state.questDone, phase: state.phase, log: state.log.length,
  };
  act(state, action);
  feel.absorb(state.fx);
  if (state.player.hp < before.hp) sfx.hurt();
  else if (action.type === 'move') sfx.step();
  if (state.player.gear.size > before.gear) sfx.gear();
  if (!before.questDone && state.questDone) { sfx.quest(); setStorm(true); }
  if (before.phase === 'play' && state.phase === 'win') sfx.win();
  if (before.phase === 'play' && state.phase === 'dead') sfx.death();
  const newLines = state.log.slice(before.log).join(' ');
  if (/wolf|howl/i.test(newLines) && state.rng.chance(0.4)) sfx.howl();
  if (/bell/i.test(newLines)) sfx.bell();
  if (/ember oil blooms/i.test(newLines)) sfx.fire();
  lastLogLength = state.log.length;
}

attachInput({
  onKey(key) {
    initAudio();
    if (screen === 'title') {
      if (key === 'Enter') {
        state = newRun(seedText || 'EMBER-7');
        screen = 'play';
        setStorm(false);
      } else if (key === 'Backspace') {
        seedText = seedText.slice(0, -1);
      } else if (/^[a-zA-Z0-9-]$/.test(key) && seedText.length < 16) {
        seedText += key.toUpperCase();
      }
      return;
    }
    if (key === 'm' || key === 'M') { toggleMute(); return; }
    if (key === 'r' || key === 'R') {
      screen = 'title';
      state = null;
      return;
    }
    if (state) doAction(keyToAction(key, state));
  },
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  feel.update(dt);
  if (screen === 'title') renderTitle(ctx, seedText, now / 1000);
  else if (state) render(ctx, state, feel, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

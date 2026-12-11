// render.js — coloured ASCII on canvas, legible at thumbnail size.
// Layout: header (title, seed, weather), the 54×36 pass, a right panel
// naming region/quest/clue/gear/deeds, and a bottom band with the choices
// bar and the log. Everything the brief requires is on screen, readable
// when shrunk — that is the screenshot contract.

import { TILE, tileKeyAt } from './tiles.js';
import { BEASTS } from './beasts.js';
import { GEAR, CONSUMABLES, gearSummary } from './gear.js';
import { regionAt, REGIONS } from './regions.js';
import { computeFov, sightRadius } from './fov.js';
import { questProgress, outcomeReport } from './state.js';
import { deedRibbon } from './deeds.js';
import { choicesFor } from './actions.js';
import { EVENTS } from './events.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
const TILE_PX = 15;
const MAP_X = 16, MAP_Y = 64;
const PANEL_X = MAP_X + 54 * TILE_PX + 18;

const INK = '#e8e2d0';
const DIM = '#9a927e';
const GOLD = '#ffd977';
const BG = '#10141c';
const PANEL = '#171d29';

export function render(ctx, state, feel, t) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHeader(ctx, state);
  drawMap(ctx, state, feel, t);
  drawPanel(ctx, state);
  drawBottom(ctx, state);
  const region = regionAt(state.player.x, state.player.y);
  const snowIntensity = state.world.storm ? 1 : region.n >= 7 ? 0.55 : region.n >= 5 ? 0.25 : 0.08;
  feel.drawSnow(ctx, VIEW_W, VIEW_H, snowIntensity, t);
  if (state.pendingEvent) drawEvent(ctx, state);
  if (state.phase === 'dead' || state.phase === 'win') drawEnd(ctx, state);
}

function text(ctx, str, x, y, color = INK, size = 14, bold = false) {
  ctx.fillStyle = color;
  ctx.font = (bold ? 'bold ' : '') + size + 'px "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxWidth, color = INK, size = 13, lineHeight = 17, bold = false) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px "DejaVu Sans Mono", monospace';
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, cy, color, size, bold);
      cy += lineHeight;
      line = word;
    } else line = trial;
  }
  if (line) { text(ctx, line, x, cy, color, size, bold); cy += lineHeight; }
  return cy;
}

function drawHeader(ctx, state) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 0, VIEW_W, 52);
  text(ctx, 'THE PASS REMEMBERS', 16, 24, GOLD, 20, true);
  text(ctx, 'the pass remembers every deed — and the storm collects', 16, 43, DIM, 12);
  const right = 'seed ' + state.seed + ' · turn ' + state.turn + ' · ' +
    (state.world.storm ? 'STORM — get home' : state.weather) +
    ' · quest: ' + state.world.quest.title;
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.font = 'bold 14px "DejaVu Sans Mono", monospace';
  ctx.fillText(right, VIEW_W - 16, 32);
  ctx.textAlign = 'left';
}

function drawMap(ctx, state, feel, t) {
  const world = state.world;
  const p = state.player;
  const radius = sightRadius(state);
  const visible = computeFov(world, p.x, p.y, radius);
  for (const k of visible) state.explored.add(k);
  const shake = feel.shakeOffset();
  const ox = MAP_X + shake.x, oy = MAP_Y + shake.y;
  ctx.fillStyle = '#0a0e14';
  ctx.fillRect(MAP_X - 4, MAP_Y - 4, 54 * TILE_PX + 8, 36 * TILE_PX + 8);
  ctx.font = 'bold ' + TILE_PX + 'px "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Telegraph danger marks first, under everything.
  for (const beast of world.beasts) {
    if (beast.state !== 'telegraph' || !beast.telegraph) continue;
    const tg = beast.telegraph;
    ctx.fillStyle = 'rgba(255,70,50,0.4)';
    if (tg.kind === 'pounce') {
      ctx.fillRect(ox + tg.x * TILE_PX, oy + tg.y * TILE_PX, TILE_PX, TILE_PX);
    } else {
      let x = beast.x, y = beast.y;
      for (let i = 0; i < 6; i++) {
        x += tg.dx; y += tg.dy;
        ctx.fillRect(ox + x * TILE_PX, oy + y * TILE_PX, TILE_PX, TILE_PX);
      }
    }
  }
  for (let y = 0; y < world.h; y++) {
    for (let x = 0; x < world.w; x++) {
      const k = x + ',' + y;
      const seen = visible.has(k);
      const known = state.explored.has(k);
      if (!seen && !known) continue;
      const key = tileKeyAt(world, x, y);
      const tile = TILE[key];
      ctx.globalAlpha = seen ? 1 : 0.58;
      ctx.fillStyle = tile.fg;
      ctx.fillText(tile.glyph, ox + (x + 0.5) * TILE_PX, oy + (y + 0.55) * TILE_PX);
    }
  }
  ctx.globalAlpha = 1;
  // Gear and item drops.
  for (const drop of world.gearDrops) {
    if (drop.taken || !visible.has(drop.x + ',' + drop.y)) continue;
    ctx.fillStyle = GEAR[drop.gear].fg;
    ctx.fillText(GEAR[drop.gear].glyph, ox + (drop.x + 0.5) * TILE_PX, oy + (drop.y + 0.55) * TILE_PX);
  }
  for (const item of world.items) {
    if (item.taken || !visible.has(item.x + ',' + item.y)) continue;
    ctx.fillStyle = CONSUMABLES[item.kind].fg;
    ctx.fillText(CONSUMABLES[item.kind].glyph, ox + (item.x + 0.5) * TILE_PX, oy + (item.y + 0.55) * TILE_PX);
  }
  if (world.relic && !world.relic.taken && visible.has(world.relic.x + ',' + world.relic.y)) {
    const pulse = 0.7 + 0.3 * Math.sin(t * 4);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fff3b0';
    ctx.fillText('✦', ox + (world.relic.x + 0.5) * TILE_PX, oy + (world.relic.y + 0.55) * TILE_PX);
    ctx.globalAlpha = 1;
  }
  // People.
  if (world.hermit && visible.has(world.hermit.x + ',' + world.hermit.y)) {
    ctx.fillStyle = '#ffb37a';
    ctx.fillText('H', ox + (world.hermit.x + 0.5) * TILE_PX, oy + (world.hermit.y + 0.55) * TILE_PX);
  }
  if (world.elder && visible.has(world.elder.x + ',' + world.elder.y)) {
    ctx.fillStyle = GOLD;
    ctx.fillText('M', ox + (world.elder.x + 0.5) * TILE_PX, oy + (world.elder.y + 0.55) * TILE_PX);
  }
  // Beasts.
  for (const beast of world.beasts) {
    if (beast.state === 'dead' || beast.state === 'driven') continue;
    if (!visible.has(beast.x + ',' + beast.y)) continue;
    const base = BEASTS[beast.kind];
    ctx.fillStyle = beast.state === 'fed' ? '#8fd89a' : base.fg;
    ctx.fillText(base.glyph, ox + (beast.x + 0.5) * TILE_PX, oy + (beast.y + 0.55) * TILE_PX);
    if (beast.hp < beast.maxHp) {
      ctx.fillStyle = '#3a4152';
      ctx.fillRect(ox + beast.x * TILE_PX, oy + beast.y * TILE_PX - 3, TILE_PX, 3);
      ctx.fillStyle = '#ff7a6a';
      ctx.fillRect(ox + beast.x * TILE_PX, oy + beast.y * TILE_PX - 3, TILE_PX * Math.max(0, beast.hp / beast.maxHp), 3);
    }
  }
  // The adventurer.
  ctx.fillStyle = 'rgba(255,217,119,0.25)';
  ctx.beginPath();
  ctx.arc(ox + (p.x + 0.5) * TILE_PX, oy + (p.y + 0.5) * TILE_PX, TILE_PX * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold ' + (TILE_PX + 3) + 'px "DejaVu Sans Mono", monospace';
  ctx.fillText('@', ox + (p.x + 0.5) * TILE_PX, oy + (p.y + 0.58) * TILE_PX);
  feel.drawParticles(ctx, ox, oy, TILE_PX);
  ctx.textAlign = 'left';
}

function bar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = '#2a3140';
  ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), 12);
  text(ctx, label, x + 4, y + 10, '#10141c', 10, true);
}

function drawPanel(ctx, state) {
  const p = state.player;
  const x = PANEL_X;
  const w = VIEW_W - x - 14;
  ctx.fillStyle = PANEL;
  ctx.fillRect(x - 8, MAP_Y - 4, w + 16, 36 * TILE_PX + 8);
  let y = MAP_Y + 18;
  const region = regionAt(p.x, p.y);
  text(ctx, 'REGION ' + region.n + '/9 — ' + region.name.toUpperCase(), x, y, GOLD, 14, true); y += 18;
  text(ctx, region.altitude + ' m · ' + (state.world.storm ? 'storm return' : 'the climb'), x, y, DIM, 12); y += 22;
  bar(ctx, x, y, w, p.hp / p.maxHp, '#e05a4a', 'HEALTH ' + p.hp + '/' + p.maxHp); y += 18;
  bar(ctx, x, y, w, p.warmth / 100, '#5ab0e0', 'WARMTH ' + Math.round(p.warmth)); y += 28;
  text(ctx, 'QUEST — ' + state.world.quest.title, x, y, GOLD, 13, true); y += 17;
  y = wrap(ctx, state.world.quest.objective, x, y, w, INK, 12, 15);
  y = wrap(ctx, '▸ ' + questProgress(state), x, y + 2, w, '#8fd89a', 12, 15, true);
  y += 6;
  text(ctx, 'TRUE CLUE', x, y, GOLD, 13, true); y += 17;
  y = wrap(ctx, state.clueKnown ? state.world.quest.clue : 'Unknown. Hermit Wren (H) in Pine Hollow, region 2, knows. Signposts lie politely.', x, y, w, state.clueKnown ? INK : DIM, 12, 15);
  y += 8;
  text(ctx, 'GEAR — doors your pack opens', x, y, GOLD, 13, true); y += 17;
  y = wrap(ctx, gearSummary(p.gear), x, y, w, INK, 12, 15);
  const missing = Object.keys(GEAR).filter((k) => !p.gear.has(k));
  if (missing.length) y = wrap(ctx, 'still out there: ' + missing.map((k) => GEAR[k].name).join(', '), x, y, w, DIM, 11, 14);
  y += 8;
  text(ctx, 'PACK', x, y, GOLD, 13, true); y += 17;
  const pack = Object.entries(p.items).filter(([, n]) => n > 0)
    .map(([k, n]) => CONSUMABLES[k].name + ' ×' + n).join(' · ') || 'empty';
  y = wrap(ctx, pack, x, y, w, INK, 12, 15);
  y += 8;
  text(ctx, 'THE LEDGER', x, y, GOLD, 13, true); y += 17;
  y = wrap(ctx, deedRibbon(state.ledger), x, y, w, '#f0c98a', 12, 15);
  y += 10;
  // Mini region map: 3×3, you-are-here.
  text(ctx, 'THE NINE REGIONS', x, y, GOLD, 13, true); y += 8;
  const cell = 34;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const idx = (2 - row) * 3 + col;
      const cx = x + col * (cell + 4), cy = y + row * (cell + 4);
      ctx.fillStyle = idx === region.n - 1 ? '#8a6a2a' : '#232b3a';
      ctx.fillRect(cx, cy, cell, cell);
      text(ctx, String(REGIONS[idx].n), cx + 4, cy + 15, idx === region.n - 1 ? '#fff' : DIM, 12, true);
      text(ctx, REGIONS[idx].name.split(' ')[0], cx + 4, cy + 29, idx === region.n - 1 ? '#fff' : DIM, 9);
    }
  }
  y += 3 * (cell + 4) + 16;
  y = wrap(ctx, 'Keys: arrows/WASD move · bump to strike · E interact · 1 potion 3 stone 4 oil 5 meat 6 flare · . wait · M mute · R new seed', x, y, w, DIM, 11, 14);
  wrap(ctx, 'Credits: design, code & ASCII art by Kit for Bon. No libraries, no asset packs — every glyph drawn in code.', x, VIEW_H - 128, w, DIM, 11, 14);
}

function drawBottom(ctx, state) {
  const y0 = MAP_Y + 36 * TILE_PX + 16;
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, y0, VIEW_W, VIEW_H - y0);
  text(ctx, 'YOUR CHOICES', 16, y0 + 20, GOLD, 13, true);
  let y = y0 + 20;
  for (const choice of choicesFor(state)) {
    y = wrap(ctx, '▸ ' + choice, 150, y, 760, INK, 12.5, 16);
  }
  const logLines = state.log.slice(-4);
  let ly = y0 + 20;
  for (const line of logLines) {
    ly = wrap(ctx, line, 930, ly, 334, DIM, 11.5, 14);
  }
}

function drawEvent(ctx, state) {
  const ev = EVENTS[state.pendingEvent.kind];
  ctx.fillStyle = 'rgba(8,10,16,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 290, y = 210, w = 700, h = 330;
  ctx.fillStyle = '#1b2231';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  text(ctx, ev.glyph + '  ' + ev.name.toUpperCase(), x + 28, y + 44, GOLD, 20, true);
  let cy = wrap(ctx, ev.prompt, x + 28, y + 82, w - 56, INK, 15, 21);
  cy += 16;
  for (const choice of ev.choices) {
    cy = wrap(ctx, '[' + choice.key + ']  ' + choice.label, x + 28, cy, w - 56, '#8fd89a', 15, 21, true);
    cy += 8;
  }
  wrap(ctx, deedRibbon(state.ledger), x + 28, y + h - 24, w - 56, DIM, 11, 14);
}

function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,16,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 240, y = 150, w = 800, h = 470;
  ctx.fillStyle = '#1b2231';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = state.phase === 'win' ? '#8fd89a' : '#e05a4a';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  text(ctx, state.phase === 'win' ? '✦ YOU CAME BACK DOWN ✦' : '☠ THE PASS KEEPS YOU', x + 36, y + 58, state.phase === 'win' ? '#8fd89a' : '#ff9a8a', 30, true);
  let cy = y + 104;
  for (const line of outcomeReport(state)) {
    cy = wrap(ctx, line, x + 36, cy, w - 72, INK, 16, 23);
    cy += 6;
  }
  cy += 10;
  cy = wrap(ctx, deedRibbon(state.ledger), x + 36, cy, w - 72, '#f0c98a', 15, 21, true);
  cy += 14;
  cy = wrap(ctx, 'Quest: ' + state.world.quest.title + ' · ' + (state.questDone ? 'done' : 'unfinished') +
    ' · gear ' + state.player.gear.size + '/6 · clue ' + (state.clueKnown ? 'known' : 'never learned'), x + 36, cy, w - 72, DIM, 14, 20);
  text(ctx, 'Press R for a new seed — the pass will remember differently.', x + 36, y + h - 36, GOLD, 15, true);
}

export function renderTitle(ctx, seedText, t) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 54px "DejaVu Sans Mono", monospace';
  ctx.fillText('THE PASS REMEMBERS', VIEW_W / 2, 150);
  ctx.fillStyle = INK;
  ctx.font = '18px "DejaVu Sans Mono", monospace';
  ctx.fillText('the pass remembers every deed — and the storm collects', VIEW_W / 2, 190);
  ctx.font = '15px "DejaVu Sans Mono", monospace';
  ctx.fillStyle = DIM;
  const lines = [
    'An original ASCII roguelike. Nine regions, one @, keyboard turns.',
    'The seed sets one quest: recover a relic, break a curse, or drive out a beast.',
    'A hermit knows the true clue. Gear gates danger. The storm changes the way home.',
    'Feed the wolves and they escort you down. Rob the shrine and the mist learns your name.',
    '',
    'HOW TO PLAY — arrows/WASD move, bump beasts to strike, E interact,',
    '1 potion · 3 stone · 4 ember oil · 5 meat · 6 flare · . wait · M mute',
    'Ordinary encounters are choices: sidestep telegraphs, take high ground,',
    'throw stones, lay fire lines, feed wolves, or simply walk away.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 250 + i * 26));
  ctx.fillStyle = PANEL;
  ctx.fillRect(VIEW_W / 2 - 220, 530, 440, 64);
  ctx.strokeStyle = GOLD;
  ctx.strokeRect(VIEW_W / 2 - 220, 530, 440, 64);
  ctx.fillStyle = INK;
  ctx.font = 'bold 22px "DejaVu Sans Mono", monospace';
  ctx.fillText('SEED: ' + seedText + (Math.floor(t * 2) % 2 ? '▌' : ''), VIEW_W / 2, 570);
  ctx.font = '14px "DejaVu Sans Mono", monospace';
  ctx.fillStyle = DIM;
  ctx.fillText('type a seed, press Enter to climb · same seed, same pass', VIEW_W / 2, 626);
  ctx.fillText('Credits: design, code & ASCII art by Kit for Bon · no libraries, no asset packs', VIEW_W / 2, 740);
  ctx.textAlign = 'left';
}

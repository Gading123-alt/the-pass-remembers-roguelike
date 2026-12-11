// rng.js — seeded randomness. One seed builds one pass, forever.
// Every random choice in the game flows through an Rng so a seed typed on
// the title screen always rebuilds the same mountain, the same quest, the
// same hermit's clue. No Math.random anywhere in game logic.

export function hashSeed(text) {
  // FNV-1a over the seed text, then a murmur-style finaliser so nearby
  // seeds ("1", "2", "3") scatter instead of rhyming.
  let h = 0x811c9dc5;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export class Rng {
  constructor(seedText) {
    this.state = hashSeed(seedText) || 0x9e3779b9;
    this.seedText = String(seedText);
  }

  // mulberry32: tiny, fast, good enough for a mountain.
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(n) { return Math.floor(this.next() * n); }
  range(lo, hi) { return lo + this.int(hi - lo + 1); }
  chance(p) { return this.next() < p; }
  pick(list) { return list[this.int(list.length)]; }

  shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Weighted pick: entries are [value, weight] pairs.
  weighted(pairs) {
    let total = 0;
    for (const [, w] of pairs) total += w;
    let roll = this.next() * total;
    for (const [value, w] of pairs) {
      roll -= w;
      if (roll <= 0) return value;
    }
    return pairs[pairs.length - 1][0];
  }

  // A child stream for one subsystem (worldgen, beasts, weather) so adding
  // a roll in one system never reshuffles the others.
  fork(label) {
    return new Rng(this.seedText + '::' + label);
  }

  // Dice notation for damage tables: roll('2d4+1').
  roll(spec) {
    const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(spec);
    if (!m) return 0;
    let total = Number(m[3] || 0);
    for (let i = 0; i < Number(m[1]); i++) total += 1 + this.int(Number(m[2]));
    return total;
  }
}

// Deterministic value noise for altitude and tree scatter.
export function noise2(seedText, x, y) {
  let h = hashSeed(seedText);
  h ^= Math.imul(x + 1, 0x9e3779b1);
  h ^= Math.imul(y + 1, 0x85ebca77);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

export function smoothNoise(seedText, x, y, scale) {
  const gx = x / scale, gy = y / scale;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = noise2(seedText, x0, y0), b = noise2(seedText, x0 + 1, y0);
  const c = noise2(seedText, x0, y0 + 1), d = noise2(seedText, x0 + 1, y0 + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

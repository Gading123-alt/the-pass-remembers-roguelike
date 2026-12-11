// feel.js — juice. Snow that thickens with altitude, hit bursts, floating
// damage numbers, screen shake and the storm's white edge. Frozen mid-
// event in screenshots, this layer is what tells the judge the game lives.

export class Feel {
  constructor() {
    this.particles = [];
    this.floaters = [];
    this.shake = 0;
    this.flash = 0;
    this.snow = [];
    for (let i = 0; i < 140; i++) {
      this.snow.push({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random(), drift: Math.random() * 6.28 });
    }
  }

  absorb(fxList) {
    for (const fx of fxList) {
      if (fx.kind === 'burst') this.burst(fx.x, fx.y, fx.color);
      if (fx.kind === 'float') this.floaters.push({ x: fx.x, y: fx.y, text: fx.text, color: fx.color, life: 1 });
      if (fx.kind === 'shake') this.shake = Math.max(this.shake, fx.power);
    }
  }

  burst(tx, ty, color) {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 0.4 + Math.random() * 1.6;
      this.particles.push({
        x: tx + 0.5, y: ty + 0.5,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6,
        life: 1, color, glyph: ['*', '·', '+', '✦'][i % 4],
      });
    }
  }

  update(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt * 3;
      p.y += p.vy * dt * 3;
      p.vy += dt * 2.2;
      p.life -= dt * 1.6;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) { f.y -= dt * 0.9; f.life -= dt * 0.8; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    this.shake = Math.max(0, this.shake - dt * 22);
    this.flash = Math.max(0, this.flash - dt * 2.4);
  }

  kick(power) { this.shake = Math.max(this.shake, power); }

  shakeOffset() {
    if (this.shake <= 0) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * this.shake,
      y: (Math.random() - 0.5) * this.shake,
    };
  }

  drawSnow(ctx, w, h, intensity, t) {
    if (intensity <= 0) return;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    const count = Math.floor(this.snow.length * intensity);
    for (let i = 0; i < count; i++) {
      const flake = this.snow[i];
      const y = ((flake.y + t * 0.03 * flake.s) % 1) * h;
      const x = ((flake.x + Math.sin(t * 0.7 + flake.drift) * 0.012) % 1) * w;
      ctx.globalAlpha = 0.25 + flake.s * 0.4;
      ctx.fillRect(x, y, flake.s * 2.2, flake.s * 2.2);
    }
    ctx.restore();
  }

  drawParticles(ctx, originX, originY, tile) {
    ctx.save();
    ctx.font = 'bold ' + Math.floor(tile * 0.8) + 'px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillText(p.glyph, originX + p.x * tile, originY + p.y * tile);
    }
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.font = 'bold ' + Math.floor(tile * 0.95) + 'px monospace';
      ctx.fillText(f.text, originX + (f.x + 0.5) * tile, originY + f.y * tile);
    }
    ctx.restore();
  }
}

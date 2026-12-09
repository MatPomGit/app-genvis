/** Browser-independent simulation. Positions in CSS px, velocities in px/s, dt in s. */
export const EFFECTS = Object.freeze(["attraction", "repulsion", "vortex", "flow"]);
export const AUTO_EFFECT_SECONDS = 20;
export const MAX_PARTICLES = 5000;
export const MAX_SPEED = 420;
export const MAX_DT = 0.05;
const finite = (n, fallback) => Number.isFinite(n) ? n : fallback;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** Automatic selection uses simulation time; manual selections stay fixed. */
export function resolveEffect(selection, elapsedSeconds) {
  if (EFFECTS.includes(selection)) return selection;
  const elapsed = Math.max(0, finite(elapsedSeconds, 0));
  return EFFECTS[Math.floor(elapsed / AUTO_EFFECT_SECONDS) % EFFECTS.length];
}

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function fieldForce(effect, x, y, sources, time, strength) {
  let ax = Math.cos(y * 0.012 + time * 0.6) * 32;
  let ay = Math.sin(x * 0.012 - time * 0.7) * 32;
  if (effect === "flow") { ax *= 3; ay *= 3; }
  for (const source of sources) {
    if (!source.active || !Number.isFinite(source.x) || !Number.isFinite(source.y)) continue;
    const dx = source.x - x, dy = source.y - y;
    const r = Math.hypot(dx, dy);
    if (r < 0.001) continue;
    const weight = clamp(finite(source.weight,1),0,2);
    const k = strength * weight * 500 / (1 + r / 160);
    const fx = dx / r * k, fy = dy / r * k;
    switch (effect) {
      case "repulsion": ax -= fx; ay -= fy; break;
      case "vortex": ax += -fy + 0.12 * fx; ay += fx + 0.12 * fy; break;
      case "flow": ax += -fy * 0.55; ay += fx * 0.55; break;
      default: ax += fx; ay += fy;
    }
  }
  return [ax, ay];
}

export class ParticleEngine {
  constructor(width, height, count = 1400, seed = 42) {
    this.seed = seed >>> 0;
    this.width = Math.max(1, finite(width, 1));
    this.height = Math.max(1, finite(height, 1));
    this.reset(count);
  }
  reset(count = this.particles?.length ?? 1400) {
    this.random = seededRandom(this.seed);
    this.time = 0;
    this.particles = [];
    this.setCount(count);
  }
  createParticle() {
    const x = this.random() * this.width, y = this.random() * this.height;
    return {x, y, px:x, py:y, vx:0, vy:0, color:Math.floor(this.random()*8)};
  }
  setCount(count) {
    const n = Math.round(clamp(finite(count, 1400), 1, MAX_PARTICLES));
    while (this.particles.length < n) this.particles.push(this.createParticle());
    this.particles.length = n;
  }
  resize(width, height) {
    const w = Math.max(1, finite(width, this.width)), h = Math.max(1, finite(height, this.height));
    for (const p of this.particles) {
      p.x *= w / this.width; p.y *= h / this.height;
      p.px = p.x; p.py = p.y;
    }
    this.width = w; this.height = h;
  }
  step(dt, sources = [], effect = "attraction", strength = 1.2) {
    dt = clamp(finite(dt, 0), 0, MAX_DT);
    if (!dt) return;
    this.time += dt;
    effect = EFFECTS.includes(effect) ? effect : "attraction";
    strength = clamp(finite(strength, 1.2), 0, 3);
    const drag = Math.exp(-1.5 * dt);
    for (const p of this.particles) {
      if (![p.x,p.y,p.vx,p.vy].every(Number.isFinite)) {
        Object.assign(p, this.createParticle());
      }
      const [ax, ay] = fieldForce(effect, p.x, p.y, sources, this.time, strength);
      p.vx = (p.vx + ax * dt) * drag;
      p.vy = (p.vy + ay * dt) * drag;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > MAX_SPEED) { p.vx *= MAX_SPEED/speed; p.vy *= MAX_SPEED/speed; }
      p.px = p.x; p.py = p.y;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < 0 || p.x >= this.width || p.y < 0 || p.y >= this.height) {
        p.x = ((p.x % this.width) + this.width) % this.width;
        p.y = ((p.y % this.height) + this.height) % this.height;
        p.px = p.x; p.py = p.y; // no cross-screen line
      }
    }
  }
}

/** Local frame-time feedback, no logging or network. Target is a user-selected ceiling. */
export class AdaptiveQuality {
  constructor(target){this.setTarget(target);}
  resetWindow(){this.elapsed=0;this.frames=0;this.fastWindows=0;}
  setTarget(target){this.count=target;this.resetWindow();}
  observe(ms,target){
    if(!Number.isFinite(ms)||ms<=0)return this.count;
    // Ignore suspended/background intervals; the visibility handler resets the window.
    if(ms>2000){this.resetWindow();return this.count;}
    this.elapsed+=ms;this.frames++;
    if(this.elapsed<1000)return this.count;
    const mean=this.elapsed/this.frames;
    this.elapsed=0;this.frames=0;
    const floor=Math.min(200,target);
    if(mean>28){
      this.fastWindows=0;
      this.count=Math.max(floor,Math.floor(this.count*0.8/50)*50);
    }else if(mean<19){
      if(++this.fastWindows>=3){
        this.count=Math.min(target,this.count+100);
        this.fastWindows=0;
      }
    }else this.fastWindows=0;
    return this.count;
  }
}

/** Browser-independent simulation. Positions in CSS px, velocities in px/s, dt in s. */
export const EFFECTS = Object.freeze(["attraction", "repulsion", "vortex", "flow", "gravity", "light-painting", "particle-hands"]);
export const AUTO_EFFECT_SECONDS = 20;
export const EFFECT_TRANSITION_SECONDS = 1.2;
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

// Validate sources and compute invariant coefficients once per simulation step.
function prepareSources(sources, strength) {
  const prepared = [];
  for (const source of sources) {
    if (!source.active || !Number.isFinite(source.x) || !Number.isFinite(source.y)) continue;
    const weight = clamp(finite(source.weight,1),0,2);
    prepared.push({x:source.x,y:source.y,k:strength * weight * 500});
  }
  return prepared;
}

function fieldForcePrepared(effect, x, y, sources, time, out) {
  let ax = Math.cos(y * 0.012 + time * 0.6) * 32;
  let ay = Math.sin(x * 0.012 - time * 0.7) * 32;
  if (effect === "flow") { ax *= 3; ay *= 3; }
  if (effect === "gravity") { ax *= 0.4; ay = ay * 0.4 + 110; }
  if (effect === "light-painting") { ax *= 0.3; ay *= 0.3; }
  if (effect === "particle-hands") {
    // Attract to the nearest sampled hand point rather than the centroid of all fingers.
    let nearest=null, distance=Infinity;
    for(const s of sources){
      const d=Math.hypot(s.x-x,s.y-y);
      if(d<distance){nearest=s;distance=d;}
    }
    if(nearest){
      const k=nearest.k*0.018/(1+distance/160);
      out[0]=ax*0.2+(nearest.x-x)*k;out[1]=ay*0.2+(nearest.y-y)*k;
      return out;
    }
  }
  for (const source of sources) {
    const dx = source.x - x, dy = source.y - y;
    const squared = dx*dx + dy*dy;
    if (squared < 0.000001) continue;
    // CSS-pixel distances are safe to square; preserve hypot for overflow.
    const r = Number.isFinite(squared) ? Math.sqrt(squared) : Math.hypot(dx,dy);
    if (r < 0.001) continue;
    const k = source.k / (1 + r / 160);
    const fx = dx / r * k, fy = dy / r * k;
    switch (effect) {
      case "repulsion": ax -= fx; ay -= fy; break;
      case "vortex": ax += -fy + 0.12 * fx; ay += fx + 0.12 * fy; break;
      case "flow": ax += -fy * 0.55; ay += fx * 0.55; break;
      case "gravity": { const g=2.2/(1+(r/130)**2);ax+=fx*g;ay+=fy*g;break; }
      case "light-painting": { const brush=3/(1+(r/75)**2);ax+=fx*brush;ay+=fy*brush;break; }
      default: ax += fx; ay += fy;
    }
  }
  out[0] = ax; out[1] = ay;
  return out;
}

export function fieldForce(effect, x, y, sources, time, strength) {
  return fieldForcePrepared(effect,x,y,prepareSources(sources,strength),time,[0,0]);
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
    this.effect = null;this.effectMix=[];this.transitionFrom=[];this.transitionElapsed=0;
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
  updateEffect(effect,dt){
    if(this.effect===null){this.effect=effect;this.effectMix=[{effect,weight:1}];return;}
    if(effect!==this.effect){
      this.effect=effect;this.transitionFrom=this.effectMix;this.transitionElapsed=0;
    }
    if(this.transitionFrom.length){
      this.transitionElapsed+=dt;
      const t=clamp(this.transitionElapsed/EFFECT_TRANSITION_SECONDS,0,1);
      const blend=t*t*(3-2*t);
      if(t===1){this.effectMix=[{effect,weight:1}];this.transitionFrom=[];return;}
      this.effectMix=EFFECTS.map(id=>({effect:id,weight:(this.transitionFrom.find(v=>v.effect===id)?.weight??0)*(1-blend)+(id===effect?blend:0)})).filter(v=>v.weight>0);
    }
  }
  effectWeight(effect){return this.effectMix.find(v=>v.effect===effect)?.weight??0;}
  step(dt, sources = [], effect = "attraction", strength = 1.2) {
    dt = clamp(finite(dt, 0), 0, MAX_DT);
    if (!dt) return;
    this.time += dt;
    effect = EFFECTS.includes(effect) ? effect : "attraction";
    this.updateEffect(effect,dt);
    strength = clamp(finite(strength, 1.2), 0, 3);
    const drag = Math.exp(-1.5 * dt);
    // Resolve each field's current geometry once, never once per particle.
    const modes=this.effectMix.map(mode=>({...mode,prepared:prepareSources(typeof sources==="function"?sources(mode.effect):sources,strength)}));
    const force = [0,0];
    for (const p of this.particles) {
      if (!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(p.vx)||!Number.isFinite(p.vy)) {
        Object.assign(p, this.createParticle());
      }
      let ax=0,ay=0;
      for(const mode of modes){
        fieldForcePrepared(mode.effect,p.x,p.y,mode.prepared,this.time,force);
        ax+=force[0]*mode.weight;ay+=force[1]*mode.weight;
      }
      p.vx = (p.vx + ax * dt) * drag;
      p.vy = (p.vy + ay * dt) * drag;
      const speedSquared = p.vx*p.vx + p.vy*p.vy;
      if (speedSquared > MAX_SPEED*MAX_SPEED) {
        const speed = Number.isFinite(speedSquared) ? Math.sqrt(speedSquared) : Math.hypot(p.vx,p.vy);
        p.vx *= MAX_SPEED/speed; p.vy *= MAX_SPEED/speed;
      }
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

/** Frame-rate independent smoothing of live force points, without retaining lost sources. */
export class SourceSmoother {
  constructor(){this.reset();}
  reset(){this.previous=[];}
  update(sources,dt,span){
    dt=clamp(finite(dt,0),0,MAX_DT);
    span=Math.max(1,finite(span,1));
    const remaining=this.previous.slice(),next=[];
    for(const source of sources){
      if(!source.active||!Number.isFinite(source.x)||!Number.isFinite(source.y))continue;
      let match=-1,distance=span*0.18;
      for(let i=0;i<remaining.length;i++){
        const old=remaining[i];
        if(old.channel!==source.channel)continue;
        const d=Math.hypot(old.rawX-source.x,old.rawY-source.y);
        if(d<distance){distance=d;match=i;}
      }
      const weight=clamp(finite(source.weight,1),0,2);
      let x=source.x,y=source.y,w=weight;
      if(match>=0){
        const old=remaining.splice(match,1)[0];
        const displacement=Math.hypot(x-old.x,y-old.y);
        const tau=0.075/(1+displacement/(span*0.035));
        const alpha=1-Math.exp(-dt/tau),beta=1-Math.exp(-dt/0.09);
        x=old.x+(x-old.x)*alpha;y=old.y+(y-old.y)*alpha;w=old.weight+(w-old.weight)*beta;
      }
      next.push({x,y,weight:w,active:true,channel:source.channel,rawX:source.x,rawY:source.y});
    }
    // Preserve the force budget even during changes in the source inventory.
    const sum=next.reduce((s,p)=>s+p.weight,0),scale=sum>4?4/sum:1;
    this.previous=next;
    return next.map(({rawX,rawY,...p})=>({...p,weight:p.weight*scale}));
  }
}

/** Local frame-time feedback, no logging or network. Target is a user-selected ceiling. */
export class AdaptiveQuality {
  constructor(target){this.setTarget(target);}
  resetWindow(){this.elapsed=0;this.frames=0;this.fastWindows=0;this.fps=null;}
  setTarget(target){this.count=target;this.resetWindow();}
  observe(ms,target){
    if(!Number.isFinite(ms)||ms<=0)return this.count;
    // Ignore suspended/background intervals; the visibility handler resets the window.
    if(ms>2000){this.resetWindow();return this.count;}
    this.elapsed+=ms;this.frames++;
    if(this.elapsed<1000)return this.count;
    const mean=this.elapsed/this.frames;
    this.fps=1000/mean;
    this.elapsed=0;this.frames=0;
    const floor=Math.min(200,target);
    if(mean>22){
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

/** Bound pixel fill/composition cost independently of CSS geometry. */
export function renderScale(width,height,dpr=1){
  const pixels=Math.max(1,width)*Math.max(1,height);
  return Math.min(2,Math.max(0.1,Number.isFinite(dpr)?dpr:1),Math.sqrt(2000000/pixels));
}

/** Browser-independent simulation. Positions in CSS px, velocities in px/s, dt in s. */
export const EFFECTS = Object.freeze(["attraction", "repulsion", "vortex", "flow", "gravity", "light-painting", "particle-hands", "particle-network"]);
// Visible particle styles complement the distinct local target geometries.
const visualProfiles=Object.freeze({
  attraction:[4,1,.94],repulsion:[2,1.3,.89],vortex:[9,.9,.94],flow:[12,.85,.93],
  gravity:[7,1.1,.92],"light-painting":[24,1.05,.97],
  "particle-hands":[2,1.45,.88],"particle-network":[3,.8,.90]
});
export function particleVisualProfile(mix){
  if(!mix.length)return {length:4,size:1,trail:.94};
  let length=0,size=0,trail=0;
  for(const {effect,weight} of mix){
    const profile=visualProfiles[effect]??visualProfiles.attraction;
    length+=profile[0]*weight;size+=profile[1]*weight;trail+=profile[2]*weight;
  }
  return {length,size,trail};
}
export const AUTO_EFFECT_SECONDS = 20;
export const EFFECT_TRANSITION_SECONDS = 1.2;
export const MAX_PARTICLES = 5000;
export const MAX_SPEED = 420;
export const MAX_DT = 0.05;
export const PALETTES=Object.freeze({
  aurora:Object.freeze(["#67e8f9","#38bdf8","#818cf8","#a78bfa","#c084fc","#e879f9","#2dd4bf","#93c5fd"]),
  ember:Object.freeze(["#ffdf91","#ffb65c","#fb923c","#f97316","#f43f5e","#fda4af","#fee2e2","#facc15"]),
  ocean:Object.freeze(["#d1fae5","#5eead4","#22d3ee","#0891b2","#38bdf8","#60a5fa","#818cf8","#bae6fd"]),
  neon:Object.freeze(["#f0abfc","#e879f9","#a855f7","#818cf8","#22d3ee","#67e8f9","#bef264","#f472b6"]),
  monochrome:Object.freeze(["#ffffff","#e5e7eb","#d1d5db","#cbd5e1","#94a3b8","#64748b","#a5b4fc","#f1f5f9"]),
  solar:Object.freeze(["#fff7ad","#fde047","#fbbf24","#fb923c","#f87171","#fda4af","#f5d0fe","#fef3c7"])
});
export const PRESETS=Object.freeze({
  balanced:Object.freeze({schemaVersion:1,effect:"attraction",count:1400,force:1.2,trail:.86,size:1.3,palette:"aurora"}),
  calm:Object.freeze({schemaVersion:1,effect:"auto",count:900,force:.6,trail:.94,size:1.1,palette:"ocean"}),
  energy:Object.freeze({schemaVersion:1,effect:"auto",count:2200,force:2,trail:.8,size:1.6,palette:"neon"}),
  network:Object.freeze({schemaVersion:1,effect:"particle-network",count:1100,force:1,trail:.65,size:1.2,palette:"monochrome"}),
  light:Object.freeze({schemaVersion:1,effect:"light-painting",count:1400,force:1.6,trail:.98,size:1.8,palette:"solar"})
});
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
  if (effect === "particle-network") { ax *= 1.6; ay *= 1.6; }
  if (effect === "particle-hands") {
    // Attract to the nearest sampled hand point rather than the centroid of all fingers.
    let nearest=null, distance=Infinity;
    for(const s of sources){
      const dx=s.x-x,dy=s.y-y;
      const d=dx*dx+dy*dy;
      if(d<distance){nearest=s;distance=d;}
    }
    if(nearest){
      const k=nearest.k*0.018/(1+Math.sqrt(distance)/160);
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
      case "particle-network": ax+=fx*.55-fy*.35;ay+=fy*.55+fx*.35;break;
      default: ax += fx; ay += fy;
    }
  }
  out[0] = ax; out[1] = ay;
  return out;
}

export function fieldForce(effect, x, y, sources, time, strength) {
  return fieldForcePrepared(effect,x,y,prepareSources(sources,strength),time,[0,0]);
}

// Shared final integration for the direct and mixed kernels.
function applyTrackedTarget(p,tx,ty,maxX,maxY,jump2,alpha,wasTracking){
  const x=clamp(tx,0,maxX),y=clamp(ty,0,maxY);
  const dx=x-p.x,dy=y-p.y;
  if(!wasTracking||!p.tracked||!Number.isFinite(p.x)||!Number.isFinite(p.y)||dx*dx+dy*dy>jump2){
    p.x=p.px=x;p.y=p.py=y;
  }else{
    p.px=p.x;p.py=p.y;p.x+=dx*alpha;p.y+=dy*alpha;
  }
  p.vx=p.vy=0;p.tracked=true;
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
    this.tracking=false;
    this.effect = null;this.effectMix=[];this.transitionFrom=[];this.transitionElapsed=0;
    this.particles = [];
    this.slotOrder=[];
    this.targetX=new Float64Array(MAX_PARTICLES);
    this.targetY=new Float64Array(MAX_PARTICLES);
    this.setCount(count);
  }
  createParticle() {
    const x = this.random() * this.width, y = this.random() * this.height;
    return {x, y, px:x, py:y, vx:0, vy:0, tracked:false, color:Math.floor(this.random()*8)};
  }
  prepareGeometry(){
    // Invariant geometry calculated only when the particle count changes.
    this.slotOrder=this.particles.map((p,i)=>{
      const phase=i*2.399963229728653;
      p.slot=((i+.5)*.618033988749895)%1;
      p.spread=Math.sqrt(((i+.5)*.754877666246693)%1);
      p.cos=Math.cos(phase);p.sin=Math.sin(phase);
      return i;
    }).sort((a,b)=>this.particles[a].slot-this.particles[b].slot);
  }
  setCount(count) {
    const n = Math.round(clamp(finite(count, 1400), 1, MAX_PARTICLES));
    if(n===this.particles.length)return;
    while (this.particles.length < n) this.particles.push(this.createParticle());
    this.particles.length = n;
    this.prepareGeometry();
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
  clearTracking(){this.tracking=false;}
  /** Persistent, neutral animation without retaining anatomical observations. */
  stepIdle(dt){
    const c=Math.cos(this.time*.12),s=Math.sin(this.time*.12);
    const alpha=1-Math.exp(-dt/.7);
    const breath=.92+.08*Math.sin(this.time*.5);
    const rx=this.width*.36*breath,ry=this.height*.36*breath;
    for(const p of this.particles){
      const x=this.width*.5+(p.cos*c-p.sin*s)*p.spread*rx;
      const y=this.height*.5+(p.sin*c+p.cos*s)*p.spread*ry;
      if(!Number.isFinite(p.x)||!Number.isFinite(p.y)){p.x=x;p.y=y;}
      p.px=p.x;p.py=p.y;
      p.x+=(x-p.x)*alpha;p.y+=(y-p.y)*alpha;
      p.vx=p.vy=0;p.tracked=false;
    }
  }
  /** Local live targets, O(N+M) per effect via sorted quantiles.
   * Trigonometry and source-dependent coefficients are outside the particle loop.
   */
  stepTracked(dt,sources=[],effect="attraction",strength=1.2){
    dt=clamp(finite(dt,0),0,MAX_DT);
    if(!dt)return;
    effect=EFFECTS.includes(effect)?effect:"attraction";
    this.updateEffect(effect,dt);
    strength=clamp(finite(strength,1.2),0,3);
    const modes=[];
    for(const mode of this.effectMix){
      let total=0;
      const points=[];
      for(const source of (typeof sources==="function"?sources(mode.effect):sources)){
        if(!source.active||!Number.isFinite(source.x)||!Number.isFinite(source.y))continue;
        const weight=clamp(finite(source.weight,1),0,2);
        if(weight<=0)continue;
        total+=weight;points.push({x:source.x,y:source.y,root:Math.sqrt(weight),cumulative:total});
      }
      if(points.length)modes.push({...mode,points,total});
    }
    const wasTracking=this.tracking;
    this.tracking=modes.length>0;
    this.time+=dt;
    if(!this.tracking){this.stepIdle(dt);return;}
    const totalMix=modes.reduce((sum,m)=>sum+m.weight,0);
    const radius=clamp(Math.min(this.width,this.height)*.085*(.8+strength/6),24,90);
    const alpha=1-Math.exp(-dt/.09),speed=.35+.55*strength;
    const particles=this.particles,order=this.slotOrder,n=particles.length,tx=this.targetX,ty=this.targetY;
    const maxX=Math.max(0,this.width-.001),maxY=Math.max(0,this.height-.001),jump2=(2.5*radius)**2;
    const single=modes.length===1;
    // The usual case integrates directly: no target-buffer clearing or second particle pass.
    if(!single){tx.fill(0,0,n);ty.fill(0,0,n);}
    for(const mode of modes){
      let offset=.12,slope=.62,ratio=1,dy=0,angle=0,weighted=false;
      switch(mode.effect){
        case "repulsion": offset=.65;slope=.65;break;
        case "vortex": angle=this.time*speed;offset=.25;slope=.75;break;
        case "flow": angle=this.time*speed*.6;offset=.3;slope=.9;ratio=.45;break;
        case "gravity": angle=this.time*speed*.75;offset=0;slope=.48;ratio=.7/.48;dy=radius*.55;break;
        case "light-painting": offset=.08;slope=.25;weighted=true;break;
        case "particle-hands": offset=.07;slope=.22;break;
        case "particle-network": offset=.25;slope=.95;break;
      }
      const c=Math.cos(angle),s=Math.sin(angle),w=mode.weight/totalMix;
      const points=mode.points,total=mode.total;
      let j=0,anchor=points[0],root=weighted?anchor.root:1;
      if(single){
        for(let k=0;k<n;k++){
          const p=particles[order[k]],threshold=p.slot*total;
          while(j<points.length-1&&anchor.cumulative<=threshold){
            anchor=points[++j];root=weighted?anchor.root:1;
          }
          const rx=radius*(offset+slope*p.spread)*root;
          const x=anchor.x+(p.cos*c-p.sin*s)*rx;
          const y=anchor.y+(p.sin*c+p.cos*s)*rx*ratio+dy;
          applyTrackedTarget(p,x,y,maxX,maxY,jump2,alpha,wasTracking);
        }
        return;
      }
      for(let k=0;k<n;k++){
        const i=order[k],p=particles[i],threshold=p.slot*total;
        while(j<points.length-1&&anchor.cumulative<=threshold){
          anchor=points[++j];root=weighted?anchor.root:1;
        }
        const rx=radius*(offset+slope*p.spread)*root;
        tx[i]+=(anchor.x+(p.cos*c-p.sin*s)*rx)*w;
        ty[i]+=(anchor.y+(p.sin*c+p.cos*s)*rx*ratio+dy)*w;
      }
    }
    for(let i=0;i<n;i++)applyTrackedTarget(particles[i],tx[i],ty[i],maxX,maxY,jump2,alpha,wasTracking);
  }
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

/** Spatial grid. At most 32 candidate checks and 3 edges per new point.
 * Only earlier points are queried; a rolling 32-point cell sample covers dense scenes.
 */
export function networkLinks(particles,radius=72,maxLinks=3){
  radius=clamp(finite(radius,72),8,160);
  maxLinks=Math.floor(clamp(finite(maxLinks,3),0,3));
  const links=[];
  if(!maxLinks)return {links,checks:0};
  const cells=new Map(),r2=radius*radius;
  const key=(x,y)=>x+","+y;
  let checks=0;
  for(let i=0;i<particles.length;i++){
    const p=particles[i];
    if(!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
    const x=Math.floor(p.x/radius),y=Math.floor(p.y/radius);
    let budget=32,added=0;
    for(let dy=-1;dy<=1&&budget&&added<maxLinks;dy++){
      for(let dx=-1;dx<=1&&budget&&added<maxLinks;dx++){
        const cell=cells.get(key(x+dx,y+dy));
        if(!cell)continue;
        // Visit recent points first, so even dense cells remain connected.
        for(let k=cell.length-1;k>=0&&budget&&added<maxLinks;k--){
          budget--;checks++;
          const j=cell[k],q=particles[j],ddx=q.x-p.x,ddy=q.y-p.y;
          if(ddx*ddx+ddy*ddy<=r2){links.push([j,i]);added++;}
        }
      }
    }
    const k=key(x,y);
    if(!cells.has(k))cells.set(k,[]);
    const cell=cells.get(k);
    if(cell.length===32)cell.shift();
    cell.push(i);
  }
  return {links,checks};
}

/** Local frame-time feedback, no logging or network. Target is a user-selected ceiling. */
export class AdaptiveQuality {
  constructor(target){this.setTarget(target);}
  resetWindow(){this.elapsed=0;this.frames=0;this.fastWindows=0;this.fps=null;}
  setTarget(target){this.count=target;this.level=0;this.resetWindow();}
  get scale(){return [1,.85,.7,.55][this.level];}
  get linkLimit(){return [3,2,1,1][this.level];}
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
      this.level=Math.min(3,this.level+1);
      this.count=Math.max(floor,Math.floor(this.count*0.8/50)*50);
    }else if(mean<19){
      if(++this.fastWindows>=3){
        this.count=Math.min(target,this.count+100);
        this.level=Math.max(0,this.level-1);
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

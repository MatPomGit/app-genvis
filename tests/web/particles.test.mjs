import test from "node:test";
import assert from "node:assert/strict";
import {ParticleEngine,fieldForce,MAX_SPEED,MAX_PARTICLES,MAX_DT,EFFECTS,EFFECT_TRANSITION_SECONDS,SourceSmoother} from "../../src/web/particles.mjs";

const source=[{x:100,y:50,active:true}];
test("force directions differ for attraction, repulsion, vortex and flow",()=>{
  const base=fieldForce("attraction",50,50,[],0,1);
  const a=fieldForce("attraction",50,50,source,0,1);
  const r=fieldForce("repulsion",50,50,source,0,1);
  const v=fieldForce("vortex",50,50,source,0,1);
  assert.ok(a[0]>base[0]);assert.ok(r[0]<base[0]);assert.ok(v[1]>base[1]);
  assert.notDeepEqual(fieldForce("flow",50,50,source,0,1),v);
  assert.deepEqual(fieldForce("attraction",50,50,[{x:NaN,y:0,active:true}],0,1),base);
});
test("same seed and steps give deterministic simulation and reset",()=>{
  const a=new ParticleEngine(200,100,50,9),b=new ParticleEngine(200,100,50,9);
  for(let i=0;i<60;i++){a.step(1/60,source);b.step(1/60,source);}
  assert.deepEqual(a.particles,b.particles);
  a.reset();assert.deepEqual(a.particles,new ParticleEngine(200,100,50,9).particles);
});
test("all modes stay finite and bounded even with extreme dt and two sources",()=>{
  for(const effect of EFFECTS){
    const e=new ParticleEngine(320,180,120,7);
    for(let i=0;i<300;i++)e.step(10,[...source,{x:300,y:150,active:true}],effect,3);
    assert.ok(Math.abs(e.time-300*MAX_DT)<1e-8);
    for(const p of e.particles){
      assert.ok([p.x,p.y,p.px,p.py,p.vx,p.vy].every(Number.isFinite));
      assert.ok(p.x>=0&&p.x<320&&p.y>=0&&p.y<180);
      assert.ok(Math.hypot(p.vx,p.vy)<=MAX_SPEED+1e-9);
    }
  }
});
test("count, resize and invalid input are bounded",()=>{
  const e=new ParticleEngine(100,50,12);
  e.setCount(100000);assert.equal(e.particles.length,MAX_PARTICLES);
  e.setCount(-5);assert.equal(e.particles.length,1);
  e.resize(200,100);assert.ok(e.particles[0].x<200);
  e.particles[0].x=NaN;e.step(1/60,source);
  assert.ok(Number.isFinite(e.particles[0].x));
  const before=JSON.stringify(e.particles);
  e.step(NaN,source);assert.equal(JSON.stringify(e.particles),before);
});
test("wrap does not generate a line across the screen",()=>{
  const e=new ParticleEngine(10,10,1);
  Object.assign(e.particles[0],{x:9.9,y:5,vx:400,vy:0});
  e.step(0.05,[],"attraction",0);
  assert.equal(e.particles[0].x,e.particles[0].px);
  assert.equal(e.particles[0].y,e.particles[0].py);
});

// The automatic mode follows simulation time, independent of wall-clock time.
test("automatic effects cycle deterministically and manual selection overrides", async ()=>{
  const {resolveEffect,AUTO_EFFECT_SECONDS,EFFECTS}=await import("../../src/web/particles.mjs");
  const period=AUTO_EFFECT_SECONDS;
  assert.equal(resolveEffect("auto",0),EFFECTS[0]);
  assert.equal(resolveEffect("auto",period-0.01),EFFECTS[0]);
  for(let i=0;i<EFFECTS.length*2;i++){
    assert.equal(resolveEffect("auto",i*period),EFFECTS[i%EFFECTS.length]);
  }
  assert.equal(resolveEffect("vortex",period*10),"vortex");
  assert.equal(resolveEffect("auto",NaN),EFFECTS[0]);
  assert.equal(resolveEffect("auto",-5),EFFECTS[0]);
});

test("adaptive particle quality respects target, floor and recovery hysteresis",async()=>{
  const {AdaptiveQuality}=await import("../../src/web/particles.mjs");
  const q=new AdaptiveQuality(1400);
  for(let i=0;i<30;i++)q.observe(40,1400);
  assert.ok(q.count<1400);
  for(let i=0;i<1000;i++)q.observe(40,1400);
  assert.equal(q.count,200);
  for(let i=0;i<65;i++)q.observe(16,1400);
  assert.equal(q.count,200);
  for(let i=0;i<150;i++)q.observe(16,1400);
  assert.ok(q.count>200&&q.count<=1400);
  q.setTarget(100);for(let i=0;i<100;i++)q.observe(40,100);
  assert.equal(q.count,100);
});

// Pre-optimization formula: independent numerical oracle for finite CSS coordinates.
function referenceForce(effect,x,y,sources,time,strength){
  let ax=Math.cos(y*0.012+time*0.6)*32,ay=Math.sin(x*0.012-time*0.7)*32;
  if(effect==="flow"){ax*=3;ay*=3;}
  for(const s of sources){
    if(!s.active||!Number.isFinite(s.x)||!Number.isFinite(s.y))continue;
    const dx=s.x-x,dy=s.y-y,r=Math.hypot(dx,dy);
    if(r<0.001)continue;
    const weight=Math.min(2,Math.max(0,Number.isFinite(s.weight)?s.weight:1));
    const k=strength*weight*500/(1+r/160);
    const fx=dx/r*k,fy=dy/r*k;
    switch(effect){
      case "repulsion":ax-=fx;ay-=fy;break;
      case "vortex":ax+=-fy+0.12*fx;ay+=fx+0.12*fy;break;
      case "flow":ax+=-fy*0.55;ay+=fx*0.55;break;
      default:ax+=fx;ay+=fy;
    }
  }
  return [ax,ay];
}
test("optimized force matches original formula across all effects and source weights",()=>{
  const sources=[
    ...Array.from({length:18},(_,i)=>({x:i*107,y:i*53,weight:i/7,active:true})),
    {x:0,y:0,active:true,weight:NaN},{x:0.0001,y:0,active:true},
    {x:0.001,y:0,active:true},{x:1e160,y:1e160,active:true},
    {x:50,y:50,active:false},{x:Infinity,y:0,active:true}
  ];
  for(const effect of EFFECTS.slice(0,4))for(const strength of [0,1.2,3])for(const [x,y] of [[0,0],[1,1],[540,960],[1920,1080]]){
    const actual=fieldForce(effect,x,y,sources,1.7,strength);
    const expected=referenceForce(effect,x,y,sources,1.7,strength);
    actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-9,JSON.stringify({effect,x,y,actual,expected})));
  }
});
test("optimized simulation preserves one-step reference physics with 18 sources",()=>{
  const sources=Array.from({length:18},(_,i)=>({x:i*23,y:i*9,weight:i/9,active:true}));
  for(const effect of EFFECTS.slice(0,4)){
    const engine=new ParticleEngine(640,480,100,42),dt=1/60;
    const expected=engine.particles.map(p=>{
      const [ax,ay]=referenceForce(effect,p.x,p.y,sources,dt,3);
      let vx=ax*dt*Math.exp(-1.5*dt),vy=ay*dt*Math.exp(-1.5*dt);
      const speed=Math.hypot(vx,vy);
      if(speed>MAX_SPEED){vx*=MAX_SPEED/speed;vy*=MAX_SPEED/speed;}
      return {x:((p.x+vx*dt)%640+640)%640,y:((p.y+vy*dt)%480+480)%480,vx,vy};
    });
    engine.step(dt,sources,effect,3);
    engine.particles.forEach((p,i)=>{for(const key of ["x","y","vx","vy"])assert.ok(Math.abs(p[key]-expected[i][key])<1e-9);});
  }
});

test("adaptive rendering bounds pixel count and reacts to moderate sustained load",async()=>{
  const {renderScale,AdaptiveQuality}=await import("../../src/web/particles.mjs");
  const scale=renderScale(3840,2160,2);
  assert.ok(Math.abs(3840*2160*scale*scale-2000000)<1e-8);
  assert.equal(renderScale(800,600,1),1);
  const q=new AdaptiveQuality(1400);
  for(let i=0;i<42;i++)q.observe(24,1400);
  assert.ok(q.count<1400);
  assert.ok(Math.abs(q.fps-1000/24)<1e-9);
  q.resetWindow();assert.equal(q.fps,null);
});

test("eight modes, distinct new forces and automatic cycle",()=>{
  assert.equal(EFFECTS.length,8);
  const a=fieldForce("attraction",50,50,source,0,1);
  for(const effect of ["gravity","light-painting","particle-hands","particle-network"])assert.notDeepEqual(fieldForce(effect,50,50,source,0,1),a);
  const left=fieldForce("particle-hands",48,50,[{x:50,y:50,active:true},{x:200,y:50,active:true}],0,1);
  assert.deepEqual(left,fieldForce("particle-hands",48,50,[{x:50,y:50,active:true}],0,1));
});
test("smooth effect transitions, interrupted transition and reset",()=>{
  const e=new ParticleEngine(320,180,4,7);
  e.step(1/60,source,"attraction");
  assert.equal(e.effectWeight("attraction"),1);
  e.step(1/60,source,"gravity");
  assert.ok(e.effectWeight("gravity")>0&&e.effectWeight("gravity")<0.01);
  for(let i=0;i<36;i++)e.step(1/60,source,"gravity");
  assert.ok(e.effectWeight("gravity")>0.45&&e.effectWeight("gravity")<0.6);
  e.step(1/60,source,"light-painting");
  assert.ok(e.effectWeight("gravity")>0.45);
  for(let i=0;i<Math.ceil(EFFECT_TRANSITION_SECONDS/MAX_DT)+1;i++)e.step(MAX_DT,source,"light-painting");
  assert.deepEqual(e.effectMix,[{effect:"light-painting",weight:1}]);
  e.reset();assert.equal(e.effectWeight("light-painting"),0);
});
test("smoother dampens jitter, follows fast motion, drops lost points and respects budget",()=>{
  const filter=new SourceSmoother();
  const point=(x,channel="hand",weight=1)=>({x,y:50,channel,weight,active:true});
  filter.update([point(100)],1/60,500);
  const p=filter.update([point(104)],1/60,500)[0];assert.ok(p.x>100&&p.x<102);
  const q=filter.update([point(160)],1/60,500)[0];assert.ok(q.x>p.x&&q.x<160);
  const r=filter.update([point(160,"eye")],1/60,500)[0];assert.equal(r.x,160);
  assert.deepEqual(filter.update([],1/60,500),[]);
  assert.equal(filter.update([point(10)],1/60,500)[0].x,10);
  const many=filter.update([point(20,"hand",2),point(30,"eye",2),point(40,"body",2)],1/60,500);
  assert.ok(many.reduce((s,p)=>s+p.weight,0)<=4.000001);
  filter.reset();assert.equal(filter.update([point(80)],1/60,500)[0].x,80);
});

test("transition mixes each live geometry, including interrupted and automatic selection",async()=>{
  const {resolveEffect,AUTO_EFFECT_SECONDS}=await import("../../src/web/particles.mjs");
  const e=new ParticleEngine(1000,400,1,7),dt=1/60,strength=1.2;
  const palm=[{x:300,y:100,weight:1.3,active:true}];
  const tip=[{x:100,y:100,weight:.845,active:true}];
  let lost=false;
  const calls=[];
  const get=mode=>{calls.push(mode);return lost?[]:mode==="light-painting"?tip:palm;};
  const check=mode=>{
    Object.assign(e.particles[0],{x:200,y:100,vx:0,vy:0});
    calls.length=0;
    e.step(dt,get,mode,strength);
    let ax=0,ay=0;
    for(const mix of e.effectMix){
      const [x,y]=fieldForce(mix.effect,200,100,lost?[]:mix.effect==="light-painting"?tip:palm,e.time,strength);
      ax+=x*mix.weight;ay+=y*mix.weight;
    }
    assert.equal(calls.length,e.effectMix.length);
    assert.deepEqual(new Set(calls),new Set(e.effectMix.map(m=>m.effect)));
    assert.ok(Math.abs(e.particles[0].vx-ax*dt*Math.exp(-1.5*dt))<1e-9);
    assert.ok(Math.abs(e.particles[0].vy-ay*dt*Math.exp(-1.5*dt))<1e-9);
  };
  check("attraction");
  check("light-painting");assert.ok(e.particles[0].vx>0,"old attraction must not reverse when geometry switches");
  check(resolveEffect("auto",4*AUTO_EFFECT_SECONDS));
  lost=true;check("particle-hands");
});

test("network grid emits unique local links with bounded dense-scene work",async()=>{
  const {networkLinks}=await import("../../src/web/particles.mjs");
  const points=[{x:0,y:0},{x:10,y:0},{x:75,y:0},{x:500,y:0}];
  const result=networkLinks(points,72,3);
  assert.deepEqual(result.links.map(x=>x.join(":")).sort(),["0:1","1:2"]);
  const dense=Array.from({length:5000},()=>({x:10,y:10}));
  const d=networkLinks(dense,72,3);
  assert.ok(d.links.length>0&&d.links.length<=dense.length*3);
  assert.equal(new Set(d.links.flat()).size,dense.length);
  assert.ok(d.checks<=dense.length*32);
  assert.equal(new Set(d.links.map(x=>x.join(":"))).size,d.links.length);
  assert.deepEqual(networkLinks(dense,72,0),{links:[],checks:0});
  assert.deepEqual(networkLinks(points,72,3),result);
});
test("presets use valid values and immutable palettes",async()=>{
  const {PRESETS,PALETTES}=await import("../../src/web/particles.mjs");
  assert.equal(Object.keys(PRESETS).length,5);assert.equal(Object.keys(PALETTES).length,6);
  for(const v of Object.values(PRESETS)){
    assert.equal(v.schemaVersion,1);
    assert.ok(v.effect==="auto"||EFFECTS.includes(v.effect));
    assert.ok(v.count>=100&&v.count<=5000&&v.count%100===0);
    assert.ok(v.force>=0&&v.force<=3&&v.trail>=0&&v.trail<=.98&&v.size>=.5&&v.size<=4);
    assert.equal(PALETTES[v.palette].length,8);assert.ok(Object.isFrozen(v));
  }
  for(const p of Object.values(PALETTES))assert.ok(p.every(c=>/^#[0-9a-f]{6}$/.test(c)));
});
test("adaptive quality reduces pixel and edge budgets and recovers with hysteresis",async()=>{
  const {AdaptiveQuality}=await import("../../src/web/particles.mjs");
  const q=new AdaptiveQuality(1400);
  for(let i=0;i<100;i++)q.observe(40,1400);
  assert.equal(q.scale,.55);assert.equal(q.linkLimit,1);assert.ok(q.count<1400);
  for(let i=0;i<65;i++)q.observe(16,1400);
  assert.equal(q.scale,.55);
  for(let i=0;i<600;i++)q.observe(16,1400);
  assert.equal(q.scale,1);assert.equal(q.linkLimit,3);
  q.setTarget(900);assert.equal(q.count,900);assert.equal(q.scale,1);
});

// Frozen 0.5.1 live kernel, test-only oracle and paired timing baseline.
const finite=(n,fallback)=>Number.isFinite(n)?n:fallback;
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
function referenceTracked(dt,sources=[],effect="attraction",strength=1.2){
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
        total+=weight;points.push({x:source.x,y:source.y,weight,cumulative:total});
      }
      if(points.length)modes.push({...mode,points,total});
    }
    const wasTracking=this.tracking;
    this.tracking=modes.length>0;
    if(!this.tracking){
      for(const p of this.particles){p.px=p.x;p.py=p.y;p.vx=p.vy=0;p.tracked=false;}
      return;
    }
    this.time+=dt;
    const totalMix=modes.reduce((sum,m)=>sum+m.weight,0);
    const radius=clamp(Math.min(this.width,this.height)*.085*(.8+strength/6),24,90);
    const alpha=1-Math.exp(-dt/.09);
    for(let i=0;i<this.particles.length;i++){
      const p=this.particles[i];
      // Fixed stratified assignment, not a random reassignment every frame.
      const slot=((i+.5)*.618033988749895)%1;
      const phase=i*2.399963229728653;
      const spread=Math.sqrt(((i+.5)*.754877666246693)%1);
      let tx=0,ty=0;
      for(const mode of modes){
        const threshold=slot*mode.total;
        const anchor=mode.points.find(q=>q.cumulative>threshold)??mode.points.at(-1);
        let angle=phase,rx=radius*(.12+.62*spread),ry=rx,dy=0;
        const speed=.35+.55*strength;
        switch(mode.effect){
          case "repulsion": rx=radius*(.65+.65*spread);ry=rx;break;
          case "vortex": angle+=this.time*speed;rx=radius*(.25+.75*spread);ry=rx;break;
          case "flow": angle+=this.time*speed*.6;rx=radius*(.3+.9*spread);ry=rx*.45;break;
          case "gravity": angle+=this.time*speed*.75;rx=radius*.48*spread;ry=radius*.7*spread;dy=radius*.55;break;
          case "light-painting": rx=radius*(.08+.25*spread)*Math.sqrt(anchor.weight);ry=rx;break;
          case "particle-hands": rx=radius*(.07+.22*spread);ry=rx;break;
          case "particle-network": rx=radius*(.25+.95*spread);ry=rx;break;
        }
        const w=mode.weight/totalMix;
        tx+=(anchor.x+Math.cos(angle)*rx)*w;
        ty+=(anchor.y+Math.sin(angle)*ry+dy)*w;
      }
      tx=clamp(tx,0,Math.max(0,this.width-.001));ty=clamp(ty,0,Math.max(0,this.height-.001));
      const jump=!wasTracking||!p.tracked||!Number.isFinite(p.x)||!Number.isFinite(p.y)||
        (p.x-tx)**2+(p.y-ty)**2>(2.5*radius)**2;
      if(jump){p.x=p.px=tx;p.y=p.py=ty;}
      else {p.px=p.x;p.py=p.y;p.x+=(tx-p.x)*alpha;p.y+=(ty-p.y)*alpha;}
      p.vx=p.vy=0;p.tracked=true;
    }
  }
test("synthetic core benchmark reports every mode without a timing gate",async()=>{
  const {networkLinks}=await import("../../src/web/particles.mjs");
  const cases=[],warmup=180,blocks=60,blockFrames=4;
  for(const count of [200,850,1400,5000])for(const effect of EFFECTS){
    const engine=new ParticleEngine(1280,720,count,42),reference=new ParticleEngine(1280,720,count,42);
    const sources=Array.from({length:effect==="particle-hands"?14:18},(_,i)=>({x:120+i*53,y:180+(i%5)*90,weight:.2,active:true}));
    const step=()=>{
      engine.stepTracked(1/60,sources,effect,1.2);
      return effect==="particle-network"?networkLinks(engine.particles):null;
    };
    const baseline=()=>{
      referenceTracked.call(reference,1/60,sources,effect,1.2);
      if(effect==="particle-network")networkLinks(reference.particles);
    };
    for(let i=0;i<warmup;i++){baseline();step();}
    const times=[],baselineTimes=[];let checks=0,links=0;
    const measureBaseline=()=>{
      const start=performance.now();
      for(let k=0;k<blockFrames;k++)baseline();
      baselineTimes.push((performance.now()-start)/blockFrames);
    };
    const measureCandidate=()=>{
      const start=performance.now();let network;
      for(let k=0;k<blockFrames;k++)network=step();
      times.push((performance.now()-start)/blockFrames);
      if(network){checks=Math.max(checks,network.checks);links=Math.max(links,network.links.length);}
    };
    for(let i=0;i<blocks;i++){
      if(i%2===0){measureBaseline();measureCandidate();}
      else {measureCandidate();measureBaseline();}
    }
    const stats=values=>{
      values.sort((a,b)=>a-b);
      return {mean:values.reduce((a,b)=>a+b,0)/values.length,median:(values[blocks/2-1]+values[blocks/2])/2,p95:values[Math.ceil(blocks*.95)-1]};
    };
    const current=stats(times),old=stats(baselineTimes);
    cases.push({effect,count,sources:sources.length,frames:blocks*blockFrames,mean_ms:current.mean,median_ms:current.median,p95_ms:current.p95,baseline_mean_ms:old.mean,baseline_median_ms:old.median,baseline_p95_ms:old.p95,speedup:current.mean>0?old.mean/current.mean:null,median_speedup:current.median>0?old.median/current.median:null,max_links:links,max_checks:checks});
    assert.ok(Number.isFinite(current.mean)&&current.mean>=0);
    assert.ok(checks<=32*count&&links<=3*count);
  }
  console.log("GENVIS_CORE_BENCHMARK "+JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,seed:42,width:1280,height:720,warmup,blocks,blockFrames,cases}));
});

test("live graphics follow moving anatomical anchors and stay visible on loss",()=>{
  for(const effect of EFFECTS){
    const e=new ParticleEngine(1000,600,200,42),dt=1/60;
    const point=(x,y)=>[{x,y,active:true,weight:1}];
    const centroid=()=>e.particles.reduce((s,p)=>s+p.x,0)/e.particles.length;
    e.stepTracked(dt,point(200,250),effect);
    assert.ok(e.tracking);
    assert.ok(e.particles.every(p=>Math.hypot(p.x-200,p.y-250)<100));
    const before=centroid();
    for(let i=0;i<18;i++)e.stepTracked(dt,point(320,250),effect);
    assert.ok(centroid()-before>100, effect+" failed to follow");
    assert.ok(e.particles.every(p=>Math.hypot(p.x-320,p.y-250)<100));
    e.stepTracked(dt,[],effect);
    assert.equal(e.tracking,false);
    const beforeIdle=e.particles.map(p=>[p.x,p.y]);
    const time=e.time;
    for(let i=0;i<60;i++)e.stepTracked(dt,[],effect);
    assert.notDeepEqual(e.particles.map(p=>[p.x,p.y]),beforeIdle);
    assert.ok(e.time>time&&e.particles.length===200);
    assert.ok(e.particles.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<1000&&p.y>=0&&p.y<600));
    e.stepTracked(dt,point(990,590),effect);
    assert.ok(e.particles.every(p=>p.x>=0&&p.x<1000&&p.y>=0&&p.y<600&&p.px===p.x&&p.py===p.y));
  }
});
test("separate body regions attract separate visible clusters, not a global centroid",()=>{
  const e=new ParticleEngine(1000,600,200,42);
  e.stepTracked(1/60,[{x:150,y:250,active:true,weight:1},{x:850,y:250,active:true,weight:1}],"attraction");
  assert.ok(e.particles.every(p=>p.x<250||p.x>750));
  assert.ok(e.particles.filter(p=>p.x<250).length>80);
  assert.ok(e.particles.filter(p=>p.x>750).length>80);
});

test("optimized sweep matches 0.5.1 live kernel including moving weighted sources and transitions",()=>{
  const a=new ParticleEngine(1000,600,500,42),b=new ParticleEngine(1000,600,500,42);
  for(const effect of EFFECTS)for(let frame=0;frame<24;frame++){
    const points=[{x:170+frame,y:210,weight:.2,active:true},{x:410,y:380,weight:1.3+frame*.01,active:true},{x:790,y:230,weight:.7,active:true}];
    a.stepTracked(1/60,points,effect,1.2);referenceTracked.call(b,1/60,points,effect,1.2);
    a.particles.forEach((p,i)=>{
      assert.ok(Math.abs(p.x-b.particles[i].x)<1e-8,effect);
      assert.ok(Math.abs(p.y-b.particles[i].y)<1e-8,effect);
    });
  }
});
test("persistent idle graphics start without input and survive count changes",()=>{
  const e=new ParticleEngine(1000,600,100,42);
  e.stepTracked(1/60,[],"attraction");
  assert.equal(e.tracking,false);assert.equal(e.particles.length,100);
  e.setCount(500);e.stepTracked(1/60,[],"vortex");
  assert.equal(e.slotOrder.length,500);
  assert.ok(e.particles.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
  e.setCount(150);e.stepTracked(1/60,source,"vortex");
  assert.ok(e.particles.every(p=>p.tracked&&Number.isFinite(p.x)&&Number.isFinite(p.y)));
  assert.equal(new Set(e.slotOrder).size,150);
});

test("single effect integrates without touching accumulation buffers, including one surviving mode",()=>{
  const e=new ParticleEngine(1000,600,1400,42),ref=new ParticleEngine(1000,600,1400,42);
  e.targetX.fill(123);e.targetY.fill(-456);
  for(const effect of EFFECTS){
    // Exercise every effect as the sole active mode, also after a partial loss.
    e.updateEffect(effect,2);ref.updateEffect(effect,2);
    const sources=[{x:170,y:210,weight:.2,active:true},{x:410,y:380,weight:1.3,active:true},{x:790,y:230,weight:.7,active:true}];
    e.stepTracked(1/60,sources,effect,1.2);referenceTracked.call(ref,1/60,sources,effect,1.2);
    assert.ok(e.targetX.every(x=>x===123));assert.ok(e.targetY.every(y=>y===-456));
    e.particles.forEach((p,i)=>{
      assert.ok(Math.abs(p.x-ref.particles[i].x)<1e-8,effect);
      assert.ok(Math.abs(p.y-ref.particles[i].y)<1e-8,effect);
    });
  }
  const sources=[{x:300,y:250,weight:1,active:true}];
  const onlyNew=mode=>mode==="attraction"?sources:[];
  e.stepTracked(1/60,onlyNew,"attraction");referenceTracked.call(ref,1/60,onlyNew,"attraction");
  assert.ok(e.targetX.every(x=>x===123));assert.ok(e.targetY.every(y=>y===-456));
  e.particles.forEach((p,i)=>assert.ok(Math.abs(p.x-ref.particles[i].x)<1e-8&&Math.abs(p.y-ref.particles[i].y)<1e-8));
});

test("all eight effects have distinct bounded visual profiles; transition is weighted",async()=>{
  const {particleVisualProfile}=await import("../../src/web/particles.mjs");
  const profiles=EFFECTS.map(effect=>particleVisualProfile([{effect,weight:1}]));
  assert.equal(new Set(profiles.map(p=>JSON.stringify(p))).size,8);
  assert.ok(profiles.every(p=>p.length>0&&p.length<=24&&p.size>0&&p.trail<=.97));
  const mix=particleVisualProfile([{effect:"attraction",weight:.5},{effect:"light-painting",weight:.5}]);
  assert.equal(mix.length,14);
  assert.ok(Number.isFinite(particleVisualProfile([]).length));
});

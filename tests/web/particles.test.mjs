import test from "node:test";
import assert from "node:assert/strict";
import {ParticleEngine,fieldForce,MAX_SPEED,MAX_PARTICLES,MAX_DT,EFFECTS} from "../../src/web/particles.mjs";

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

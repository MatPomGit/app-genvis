import {ParticleEngine,resolveEffect,AdaptiveQuality,renderScale,SourceSmoother,PALETTES,PRESETS,networkLinks} from "./particles.mjs";
import {CameraController,shouldAutoStartCamera} from "./hands.mjs";
import {loadPreferredTracker} from "./vision-client.mjs";
import {DiagnosticRenderer} from "./diagnostics.mjs";

const el = id => document.getElementById(id);
const canvas = el("canvas"), ctx = canvas.getContext("2d", {alpha:false});
const stage = el("stage");
const overlay=el("trackingOverlay"), overlayCtx=overlay.getContext("2d");
const diagnosticsButton=el("diagnostics"), trackingInfo=el("trackingInfo"), perfInfo=el("perfInfo");
const diagnosticRenderer=new DiagnosticRenderer(overlayCtx);
let diagnosticsEnabled=true;
function clearDiagnostics(){
  if(!overlay.hidden)overlayCtx.clearRect(0,0,width,height);
  diagnosticRenderer.reset();overlay.hidden=true;trackingInfo.hidden=true;
}
function showDiagnostics(now,tracked){
  if(!diagnosticsEnabled||camera.state!=="active"){clearDiagnostics();return;}
  overlay.hidden=false;trackingInfo.hidden=false;
  const groups=camera.diagnostics(now);
  diagnosticRenderer.draw(width,height,groups,[]);
  const message=tracked.length?`Wykryto: dłonie ${groups.hand?.length??0} · twarz ${groups.face?.length??0} · ciało ${groups.pose?.length??0}`:"Pokaż dłoń, twarz lub sylwetkę przed kamerą";
  if(trackingInfo.textContent!==message)trackingInfo.textContent=message;
}
const settings = {...PRESETS.balanced};
const palettes = PALETTES;
const bg = "#080b14";
const colorBuckets=Array.from({length:8},()=>[]);
const engine = new ParticleEngine(1,1,settings.count,42);
const quality = new AdaptiveQuality(settings.count);
const smoothers = new Map();
const pointer = {x:0,y:0,active:false};
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches, last = null, frame = 0;
let width = 1, height = 1, appliedScale=1, inputKind="idle";
const effectInfo=el("effectInfo");
const video=el("webcam"), cameraButton=el("camera"), preview=el("preview");
let cameraMessage="Tryb kursora";
const camera=new CameraController({video,createDetector:loadPreferredTracker,requestStream:options=>navigator.mediaDevices.getUserMedia(options),onState:(state,message)=>{
  cameraMessage=message||"Tryb kursora";
  cameraButton.textContent=state==="starting"?"Anuluj":state==="active"?"Wyłącz kamerę":"Włącz kamerę";
  cameraButton.setAttribute("aria-pressed",String(state==="active"));
  preview.disabled=state!=="active";video.hidden=state!=="active"||!preview.checked;
  diagnosticsButton.disabled=state!=="active";
  if(state==="active"){camera.detector?.setDiagnostics?.(diagnosticsEnabled);}
  else {smoothers.clear();clearDiagnostics();}
  el("status").textContent=paused?"Pauza · "+cameraMessage:cameraMessage;
}});
function startCamera(){
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){cameraMessage="Kamera wymaga HTTPS lub localhost";syncAnimation();return;}
  if(paused){paused=false;syncAnimation();}
  void camera.start();
}
cameraButton.addEventListener("click",()=>{
  if(camera.state==="active"||camera.state==="starting"){camera.stop();return;}
  startCamera();
});
preview.addEventListener("change",()=>{video.hidden=camera.state!=="active"||!preview.checked;});
diagnosticsButton.addEventListener("click",()=>{
  diagnosticsEnabled=!diagnosticsEnabled;
  diagnosticsButton.setAttribute("aria-pressed",String(diagnosticsEnabled));
  camera.detector?.setDiagnostics?.(diagnosticsEnabled);
  if(!diagnosticsEnabled)clearDiagnostics();
});

function paint(clear = false, dt = 1/60) {
  if(!engine.tracking){
    if(clear||canvas.dataset.input!=="idle"){ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);}
    canvas.dataset.links="0";return;
  }
  if (clear) {ctx.fillStyle=bg;}
  else {
    const light=engine.effectWeight("light-painting");
    const trail=settings.trail+(Math.max(settings.trail,0.985)-settings.trail)*light;
    const opacity = 1 - Math.pow(trail, Math.max(0.001,dt*60));
    ctx.fillStyle = "rgba(8,11,20," + opacity + ")";
  }
  ctx.fillRect(0,0,width,height);
  const palette = palettes[settings.palette];
  const network=engine.effectWeight("particle-network");
  let linkCount=0;
  if(network>0){
    const {links}=networkLinks(engine.particles,72,quality.linkLimit);
    linkCount=links.length;
    ctx.save();ctx.globalAlpha=.24*network;ctx.strokeStyle=palette[0];ctx.lineWidth=.65;ctx.beginPath();
    for(const [i,j] of links){
      const a=engine.particles[i],b=engine.particles[j];
      ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
    }
    ctx.stroke();ctx.restore();
  }
  canvas.dataset.links=String(linkCount);
  ctx.lineWidth=settings.size;
  ctx.lineCap="round";
  for(const bucket of colorBuckets)bucket.length=0;
  for(const particle of engine.particles)colorBuckets[particle.color].push(particle);
  for (let color=0;color<palette.length;color++) {
    ctx.strokeStyle=palette[color];
    ctx.beginPath();
    for (const p of colorBuckets[color]) {
      ctx.moveTo(p.px,p.py);
      ctx.lineTo(p.x === p.px && p.y === p.py ? p.x+0.2 : p.x,p.y);
    }
    ctx.stroke();
  }
}
function resize() {
  const box=canvas.getBoundingClientRect();
  const nextW=Math.max(1,box.width), nextH=Math.max(1,box.height);
  pointer.x=pointer.active ? pointer.x*nextW/width : nextW/2;
  pointer.y=pointer.active ? pointer.y*nextH/height : nextH/2;
  width=nextW;height=nextH;
  smoothers.clear();
  engine.resize(width,height);
  resizeBuffers();
}
function resizeBuffers(){
  appliedScale=quality.scale;
  const dpr=renderScale(width,height,window.devicePixelRatio || 1)*appliedScale;
  canvas.width=Math.max(1,Math.round(width*dpr));
  canvas.height=Math.max(1,Math.round(height*dpr));
  ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
  overlay.width=canvas.width;overlay.height=canvas.height;
  overlayCtx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
  diagnosticRenderer.reset();
  paint(true);
}
function tick(now) {
  frame=0;
  if (paused || document.hidden) {last=null;return;}
  const dt=last===null ? 1/60 : Math.min(0.05,Math.max(0,(now-last)/1000));
  if(last!==null){
    const count=quality.observe(now-last,settings.count);
    if(count!==engine.particles.length)engine.setCount(count);
    if(appliedScale!==quality.scale)resizeBuffers();
    if(quality.fps!==null){
      const mode=camera.detector?.executionMode;
      const backend=mode==="worker"?"Worker "+camera.detector.backend:mode==="main"?"CPU": "";
      const label=Math.round(quality.fps)+" FPS · "+count+" cząst. · "+Math.round(quality.scale*100)+"%"+(backend?" · "+backend:"");
      perfInfo.dataset.inference=mode??"";
      perfInfo.dataset.sampled=String(camera.detector?.sampledModels??0);
      if(perfInfo.textContent!==label)perfInfo.textContent=label;
    }
  }
  last=now;
  const t=engine.time;
  const effect=resolveEffect(settings.effect,t);
  const sampled=camera.sample(now,width,height,effect);
  const cameraEngaged=camera.state==="active"||camera.state==="starting";
  const fallback=!cameraEngaged&&pointer.active?[pointer]:[];
  const nextInput=sampled.length?"camera":fallback.length?"cursor":"idle";
  const inputChanged=nextInput!==inputKind;
  if(inputChanged)engine.clearTracking();
  inputKind=nextInput;
  const tracked=[];
  const span=Math.hypot(width,height);
  engine.stepTracked(dt,mode=>{
    if(!smoothers.has(mode))smoothers.set(mode,new SourceSmoother());
    const points=smoothers.get(mode).update(mode===effect?sampled:camera.cachedSources(now,width,height,mode),dt,span);
    const weight=engine.effectWeight(mode);
    for(const point of points)tracked.push({...point,weight:point.weight*weight});
    return points.length?points:fallback;
  },effect,settings.force);
  for(const mode of smoothers.keys())if(!engine.effectWeight(mode))smoothers.delete(mode);
  if(canvas.dataset.effect!==engine.effect)canvas.dataset.effect=engine.effect;
  const effectName=Array.from(el("effect").options).find(o=>o.value===engine.effect)?.textContent??engine.effect;
  const info=effectName+" · "+(engine.tracking?(cameraEngaged?"sterowanie ciałem":"sterowanie kursorem"):(cameraEngaged?"oczekuję na detekcję":"porusz kursorem"));
  if(effectInfo.textContent!==info)effectInfo.textContent=info;
  paint(inputChanged,dt);
  canvas.dataset.input=engine.tracking?inputKind:"idle";
  showDiagnostics(now,tracked);
  frame=requestAnimationFrame(tick);
}
function syncAnimation() {
  if (frame) cancelAnimationFrame(frame);
  frame=0;last=null;quality.resetWindow();perfInfo.textContent="";
  el("pause").textContent=paused?"Wznów":"Pauza";
  el("pause").setAttribute("aria-pressed",String(paused));
  el("status").textContent=paused?"Pauza · "+cameraMessage:cameraMessage;
  if (!paused && !document.hidden) frame=requestAnimationFrame(tick);
}
function updatePointer(event) {
  const box=canvas.getBoundingClientRect();
  pointer.x=Math.max(0,Math.min(width,event.clientX-box.left));
  pointer.y=Math.max(0,Math.min(height,event.clientY-box.top));
  pointer.active=true;
}
canvas.addEventListener("pointermove",updatePointer);
canvas.addEventListener("pointerdown",event=>{updatePointer(event);canvas.setPointerCapture(event.pointerId);});
canvas.addEventListener("pointerleave",()=>{pointer.active=false;});
canvas.addEventListener("pointercancel",()=>{pointer.active=false;});
canvas.addEventListener("pointerup",event=>{if(event.pointerType!=="mouse")pointer.active=false;});
canvas.addEventListener("keydown",event=>{
  const delta={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[event.key];
  if (!delta) return;
  event.preventDefault();
  pointer.x=Math.max(0,Math.min(width,pointer.x+delta[0]));
  pointer.y=Math.max(0,Math.min(height,pointer.y+delta[1]));
  pointer.active=true;
});
canvas.addEventListener("blur",()=>{pointer.active=false;});
for (const name of ["count","force","trail","size"]) {
  el(name).addEventListener("input",()=>{
    settings[name]=Number(el(name).value);
    el("preset").value="custom";
    el(name+"Value").value=el(name).value;
    if(name==="count"){quality.setTarget(settings.count);engine.setCount(settings.count);if(appliedScale!==quality.scale)resizeBuffers();}
    if(paused)paint(true);
  });
}
for(const name of ["effect","palette"])el(name).addEventListener("change",()=>{
  settings[name]=el(name).value;el("preset").value="custom";if(paused)paint(true);
});
el("preset").addEventListener("change",()=>{
  const preset=PRESETS[el("preset").value];
  if(!preset)return;
  Object.assign(settings,preset);
  for(const name of ["count","force","trail","size"]){
    el(name).value=String(settings[name]);el(name+"Value").value=el(name).value;
  }
  el("effect").value=settings.effect;el("palette").value=settings.palette;
  quality.setTarget(settings.count);engine.setCount(settings.count);
  if(appliedScale!==quality.scale)resizeBuffers();
  if(paused)paint(true);
});
el("pause").addEventListener("click",()=>{paused=!paused;if(paused)camera.stop();syncAnimation();});
el("reset").addEventListener("click",()=>{quality.setTarget(settings.count);engine.reset(settings.count);smoothers.clear();pointer.active=false;inputKind="idle";if(appliedScale!==quality.scale)resizeBuffers();else paint(true);});
el("fullscreen").addEventListener("click",async()=>{
  try{
    if(document.fullscreenElement) await document.exitFullscreen();
    else await stage.requestFullscreen();
  }catch{el("status").textContent="Pełny ekran niedostępny";}
});
document.addEventListener("visibilitychange",()=>{if(document.hidden)camera.stop();syncAnimation();});
window.addEventListener("pagehide",()=>camera.stop());
window.addEventListener("resize",resize);
new ResizeObserver(resize).observe(stage);
resize();
syncAnimation();
// One automatic attempt on opening a visible page. Browser consent is mandatory;
// refusal, pause or manual stop never triggers another automatic request.
if(shouldAutoStartCamera({paused,hidden:document.hidden,search:location.search}))startCamera();

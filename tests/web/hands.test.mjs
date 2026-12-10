import test from "node:test";
import assert from "node:assert/strict";
import {handSources,HandGestureTracker,CameraController,guardVisionFetch,inferenceInterval,shouldAutoStartCamera} from "../../src/web/hands.mjs";
const hand=(x=.2,y=.3)=>Array.from({length:21},(_,i)=>({x:x+(i===9?.1:0),y,z:0}));
function fake(){
  let stopped=0,closed=0,calls=[];
  let onEnded;
  const track={readyState:"live",stop(){stopped++;},addEventListener(type,fn){if(type==="ended")onEnded=fn;}};
  const stream={getTracks:()=>[track]};
  const video={readyState:2,currentTime:1,videoWidth:640,videoHeight:480,srcObject:null,pause(){},async play(){}};
  const detector={detectForVideo(v,t){calls.push(t);return {landmarks:[hand(),hand(.7,.5)]};},close(){closed++;}};
  const camera=new CameraController({video,requestStream:async()=>stream,createDetector:async()=>detector});
  return {camera,video,stream,detector,track,calls,end:()=>onEnded?.(),stopped:()=>stopped,closed:()=>closed};
}
test("two mirrored sources, pinch weight and invalid data",()=>{
  const result=handSources([hand(),hand(.7,.5),hand()],4/3);
  assert.equal(result.length,2);
  assert.ok(Math.abs(result[0].x-.78)<1e-9);
  assert.ok(result[0].weight>1);assert.equal(result[1].y,.5);
  assert.deepEqual(handSources([[{x:NaN,y:0}]]),[]);
  assert.deepEqual(handSources(null),[]);
});
test("camera lifecycle, cadence, stale sample and stop",async()=>{
  const f=fake();await f.camera.start();assert.equal(f.camera.state,"active");
  assert.equal(f.camera.sample(100,100,100).length,2);
  assert.equal(f.camera.sample(120,100,100).length,2);
  assert.equal(f.calls.length,1);
  f.video.currentTime=2;f.camera.sample(160,100,100);assert.deepEqual(f.calls,[100,160]);
  assert.deepEqual(f.camera.sample(500,100,100),[]);
  f.camera.stop();assert.equal(f.camera.state,"idle");assert.equal(f.stopped(),1);assert.equal(f.closed(),1);
  assert.equal(f.video.srcObject,null);assert.deepEqual(f.camera.sample(600,1,1),[]);
});
test("permission refusal and inference error release resources",async()=>{
  const f=fake();f.camera.requestStream=async()=>{throw Object.assign(new Error(),{name:"NotAllowedError"});};
  await f.camera.start();assert.equal(f.camera.state,"error");assert.equal(f.closed(),1);
  const g=fake();await g.camera.start();g.detector.detectForVideo=()=>{throw Error("synthetic");};
  assert.deepEqual(g.camera.sample(100,10,10),[]);assert.equal(g.stopped(),1);assert.equal(g.closed(),1);
});
test("cancellation during permission prompt stops late stream",async()=>{
  const f=fake();let resolve;f.camera.requestStream=()=>new Promise(r=>{resolve=r;});
  const pending=f.camera.start();while(!resolve)await Promise.resolve();f.camera.stop();
  resolve(f.stream);await pending;assert.equal(f.camera.state,"idle");assert.equal(f.stopped(),1);assert.equal(f.closed(),1);
});
test("cancellation during model initialization closes late detector",async()=>{
  const f=fake();let resolve;f.camera.createDetector=()=>new Promise(r=>{resolve=r;});
  const pending=f.camera.start();while(!resolve)await Promise.resolve();f.camera.stop();resolve(f.detector);await pending;
  assert.equal(f.camera.state,"idle");assert.equal(f.closed(),1);assert.equal(f.stopped(),0);
});

test("lost hand and invalid timestamps do not keep stale interaction",async()=>{
  const f=fake();await f.camera.start();assert.equal(f.camera.sample(100,100,100).length,2);
  assert.deepEqual(f.camera.sample(NaN,100,100),[]);
  assert.deepEqual(f.camera.sample(90,100,100),[]);
  f.video.currentTime=2;f.detector.detectForVideo=()=>({landmarks:[]});
  assert.deepEqual(f.camera.sample(160,100,100),[]);
  f.camera.stop();
});
test("ended track, playback error and pre-ended stream release detector",async()=>{
  const f=fake();await f.camera.start();f.end();
  assert.equal(f.camera.state,"idle");assert.equal(f.stopped(),1);assert.equal(f.closed(),1);
  const g=fake();g.video.play=async()=>{throw Error("playback")};await g.camera.start();
  assert.equal(g.camera.state,"error");assert.equal(g.stopped(),1);assert.equal(g.closed(),1);
  const j=fake();j.track.readyState="ended";await j.camera.start();
  assert.equal(j.camera.state,"idle");assert.equal(j.stopped(),1);assert.equal(j.closed(),1);
});
test("restart after cancellation does not resurrect an earlier stream",async()=>{
  const f=fake();let resolve;
  f.camera.requestStream=()=>new Promise(r=>{resolve=r;});
  const first=f.camera.start();while(!resolve)await Promise.resolve();f.camera.stop();
  const next=fake();f.camera.createDetector=async()=>next.detector;
  f.camera.requestStream=async()=>next.stream;
  await f.camera.start();resolve(f.stream);await first;
  assert.equal(f.camera.state,"active");assert.equal(f.video.srcObject,next.stream);
  assert.equal(f.stopped(),1);assert.equal(next.stopped(),0);
  f.camera.stop();assert.equal(next.stopped(),1);assert.equal(next.closed(),1);
});

test("cancelled initialization is serialized with restart",async()=>{
  const f=fake();let finish,started=0;
  f.camera.createDetector=async()=>{started++;if(started===1)return new Promise(r=>{finish=r;});return f.detector;};
  const first=f.camera.start();while(!finish)await Promise.resolve();
  f.camera.stop();const second=f.camera.start();
  await Promise.resolve();assert.equal(started,1);
  finish({close(){},detectForVideo(){throw Error("stale");}});
  await Promise.all([first,second]);assert.equal(started,2);
  assert.equal(f.camera.state,"active");f.camera.stop();
});

test("usage logging guard rejects exact Google origin without forwarding or reading body",async()=>{
  const calls=[];
  const native=function(...args){calls.push({receiver:this,args});return Promise.resolve("native");};
  const guard=guardVisionFetch(native,"https://genvis.example/app-genvis/");
  const endpoint="https://odml.pa.googleapis.com/v1/log";
  const request=new Request(endpoint,{method:"POST",body:"synthetic"});
  for(const input of [endpoint,new URL(endpoint),request,"https://ODML.PA.GOOGLEAPIS.COM:443/v1/log"]){
    await assert.rejects(guard(input),/usage logging blocked/);
  }
  assert.equal(request.bodyUsed,false);
  assert.equal(calls.length,0);
  const receiver={fetch:guard},init={method:"GET"};
  for(const input of ["./vendor/hand_landmarker.task","https://odml.pa.googleapis.com.example.invalid/v1/log","https://other.invalid/", "http://["]){
    assert.equal(await receiver.fetch(input,init),"native");
    assert.equal(calls.at(-1).receiver,receiver);
    assert.deepEqual(calls.at(-1).args,[input,init]);
  }
  const sameOrigin=new Request("https://genvis.example/app-genvis/vendor/vision_bundle.mjs");
  await receiver.fetch(sameOrigin);
  assert.equal(calls.at(-1).args[0],sameOrigin);
  assert.equal(calls.at(-1).args.length,1);
});

test("multimodal inference backs off under load, recovers and resets on stop",async()=>{
  const f=fake();let calls=0,clock=0,cost=40;
  f.camera.clock=()=>clock;
  f.detector.detectSources=()=>{calls++;clock+=cost;return [];};
  await f.camera.start();
  f.camera.sample(0,100,100);assert.equal(calls,1);assert.equal(f.camera.inferenceInterval,100);
  f.video.currentTime++;
  f.camera.sample(50,100,100);assert.equal(calls,1);
  cost=2;f.camera.sample(100,100,100);assert.equal(calls,2);assert.equal(f.camera.inferenceInterval,90);
  assert.equal(inferenceInterval(50,1),50);
  assert.equal(inferenceInterval(50,1000),100);
  f.camera.stop();assert.equal(f.camera.inferenceInterval,50);
});

test("initial camera policy honors opt-out, hidden tab and reduced motion",()=>{
  assert.equal(shouldAutoStartCamera({paused:false,hidden:false}),true);
  assert.equal(shouldAutoStartCamera({paused:true,hidden:false}),false);
  assert.equal(shouldAutoStartCamera({paused:false,hidden:true}),false);
  assert.equal(shouldAutoStartCamera({paused:false,hidden:false,search:"?camera=off"}),false);
});

test("worker failure on a frozen video releases camera without new frames",async()=>{
  const f=fake();let calls=0,failed=false;
  f.detector.detectSources=()=>{calls++;return [];};
  f.detector.checkHealth=()=>{if(failed)throw Error("worker unavailable");};
  await f.camera.start();f.camera.sample(100,100,100);
  failed=true;assert.deepEqual(f.camera.sample(120,100,100),[]);
  assert.equal(calls,1);assert.equal(f.camera.state,"idle");
  assert.equal(f.stopped(),1);assert.equal(f.closed(),1);assert.equal(f.video.srcObject,null);
});

test("pinch has hysteresis and clears after loss",()=>{
  const tracker=new HandGestureTracker();
  const gesture=ratio=>{const points=hand();points[8]={x:points[4].x+ratio*0.1,y:points[4].y};return [points];};
  const read=ratio=>tracker.update(gesture(ratio))[0];
  assert.equal(read(0.2).pinched,true);
  assert.equal(read(0.45).pinched,true);
  assert.equal(read(0.7).pinched,false);
  assert.equal(read(0.45).pinched,false);
  assert.equal(read(0.2).tips.length,6);
  assert.deepEqual(tracker.update([]),[]);
  assert.equal(read(0.45).pinched,false);
});

test("camera cached geometry reweights without inference and expires with the frame",async()=>{
  const f=fake();let calls=0;
  f.detector.detectSources=()=>{calls++;return [];};
  f.detector.sources=(now,mode)=>[{x:mode==="light-painting"?.1:.3,y:.2,active:true}];
  await f.camera.start();
  assert.equal(f.camera.sample(100,1000,100,"attraction")[0].x,300);
  assert.equal(f.camera.cachedSources(100,1000,100,"light-painting")[0].x,100);
  assert.equal(calls,1);
  assert.deepEqual(f.camera.cachedSources(351,1000,100,"attraction"),[]);
  f.camera.stop();assert.deepEqual(f.camera.cachedSources(100,1000,100),[]);
});
test("plain hand controller clears pinch after a stale frame",async()=>{
  const f=fake();let ratio=.2;
  f.detector.detectForVideo=()=>{const p=hand();p[8]={x:p[4].x+ratio*.1,y:p[4].y};return {landmarks:[p]};};
  await f.camera.start();
  assert.equal(f.camera.sample(100,100,100)[0].pinched,true);
  ratio=.45;f.video.currentTime++;
  assert.equal(f.camera.sample(160,100,100)[0].pinched,true);
  f.video.currentTime++;
  assert.equal(f.camera.sample(700,100,100)[0].pinched,false);
  f.camera.stop();
});

test("busy worker does not consume new camera frame or pretend to refresh inference",async()=>{
  const f=fake();let calls=0;
  f.detector.detectSources=()=>{calls++;return [];};f.detector.executionMode="worker";
  await f.camera.start();f.camera.sample(100,100,100);
  f.video.currentTime=2;f.detector.pending={id:1};
  f.camera.sample(160,100,100);assert.equal(calls,1);assert.equal(f.camera.lastInference,100);
  f.detector.pending=null;f.camera.sample(161,100,100);assert.equal(calls,2);
  f.camera.stop();
});

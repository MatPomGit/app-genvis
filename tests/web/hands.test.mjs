import test from "node:test";
import assert from "node:assert/strict";
import {handSources,CameraController} from "../../src/web/hands.mjs";
const hand=(x=.2,y=.3)=>Array.from({length:21},(_,i)=>({x:x+(i===9?.1:0),y,z:0}));
function fake(){
  let stopped=0,closed=0,calls=[];
  const track={stop(){stopped++;},addEventListener(){}};
  const stream={getTracks:()=>[track]};
  const video={readyState:2,currentTime:1,videoWidth:640,videoHeight:480,srcObject:null,pause(){},async play(){}};
  const detector={detectForVideo(v,t){calls.push(t);return {landmarks:[hand(),hand(.7,.5)]};},close(){closed++;}};
  const camera=new CameraController({video,requestStream:async()=>stream,createDetector:async()=>detector});
  return {camera,video,stream,detector,calls,stopped:()=>stopped,closed:()=>closed};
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
  const pending=f.camera.start();await Promise.resolve();f.camera.stop();
  resolve(f.stream);await pending;assert.equal(f.camera.state,"idle");assert.equal(f.stopped(),1);assert.equal(f.closed(),1);
});
test("cancellation during model initialization closes late detector",async()=>{
  const f=fake();let resolve;f.camera.createDetector=()=>new Promise(r=>{resolve=r;});
  const pending=f.camera.start();f.camera.stop();resolve(f.detector);await pending;
  assert.equal(f.camera.state,"idle");assert.equal(f.closed(),1);assert.equal(f.stopped(),0);
});

import test from "node:test";
import assert from "node:assert/strict";
import {WorkerVisionTracker,loadWorkerVisionTracker} from "../../src/web/vision-client.mjs";
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function fake(){
  let terminated=0,closed=0;
  const messages=[];
  const worker={postMessage(data,transfer){messages.push({data,transfer});},terminate(){terminated++;}};
  const bitmap={close(){closed++;}};
  const tracker=new WorkerVisionTracker(worker,[{kind:"hand",delegate:"CPU"}],async()=>bitmap);
  return {worker,bitmap,tracker,messages,closed:()=>closed,terminated:()=>terminated};
}
test("one frame in flight, reweight cached observations, expire, discard stale replies",async()=>{
  const f=fake(),t=f.tracker;
  assert.deepEqual(t.detectSources({},0,"flow"),[]);
  t.detectSources({},50,"flow");await turn();
  assert.equal(f.messages.length,1);assert.equal(f.messages[0].transfer[0],f.bitmap);
  const id=f.messages[0].data.id;
  const tasks=[{kind:"hand",active:true,at:0,points:[{x:.3,y:.4,weight:1,kind:"hand",active:true}],landmarks:[[{}]],delegate:"CPU"}];
  f.worker.onmessage({data:{type:"result",id:id+1,epoch:0,tasks}});assert.equal(t.completed,0);
  f.worker.onmessage({data:{type:"result",id,epoch:0,tasks}});assert.equal(t.completed,1);
  assert.notDeepEqual(t.sources(1,"flow"),t.sources(1,"attraction"));
  assert.deepEqual(t.sources(351,"flow"),[]);
  assert.equal(t.diagnostics(10).hand.length,1);
  t.setDiagnostics(false);assert.deepEqual(t.diagnostics(10),{});
  t.close();assert.equal(f.terminated(),1);assert.deepEqual(t.sources(10,"flow"),[]);
});
test("late bitmap closed after stop; stalled worker detected",async()=>{
  const f=fake();let resolve;
  f.tracker.capture=()=>new Promise(r=>{resolve=r;});
  f.tracker.detectSources({},0,"flow");await turn();
  f.tracker.close();resolve(f.bitmap);await turn();
  assert.equal(f.closed(),1);assert.equal(f.messages.length,0);
  const g=fake();g.tracker.detectSources({},0,"flow");
  assert.throws(()=>g.tracker.detectSources({},3001,"flow"),/timed out/);g.tracker.close();
});
test("worker startup success, failure and cancellation terminate correctly",async()=>{
  let terminated=0;
  const worker={terminate(){terminated++;},postMessage(){queueMicrotask(()=>this.onmessage({data:{type:"ready",models:[{kind:"hand",delegate:"GPU"}]}}));}};
  const tracker=await loadWorkerVisionTracker(()=>false,{createWorker:()=>worker});
  assert.equal(tracker.backend,"GPU");tracker.close();assert.equal(terminated,1);
  const failing={terminate(){terminated++;},postMessage(){queueMicrotask(()=>this.onmessage({data:{type:"fatal"}}));}};
  await assert.rejects(loadWorkerVisionTracker(()=>false,{createWorker:()=>failing}),/unavailable/);
  assert.equal(terminated,2);
  assert.equal(await loadWorkerVisionTracker(()=>true,{createWorker:()=>{throw Error("not called")}}),null);
});

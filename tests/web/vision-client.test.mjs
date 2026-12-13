import test from "node:test";
import assert from "node:assert/strict";
import {WorkerVisionTracker,loadWorkerVisionTracker,captureOptions,loadPreferredTracker} from "../../src/web/vision-client.mjs";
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

test("three consecutive capture failures clear observations and stop retrying",async()=>{
  const f=fake(),tracker=f.tracker;
  tracker.capture=async()=>{throw Error("capture failed");};
  for(let i=0;i<3;i++){tracker.detectSources({},i*50,"flow");await turn();}
  assert.equal(tracker.failed,true);assert.deepEqual(tracker.tasks,[]);
  assert.throws(()=>tracker.detectSources({},200,"flow"),/unavailable/);tracker.close();
});
test("delta observations preserve unchanged references; recovery resets model cache",async()=>{
  const f=fake(),tracker=f.tracker;
  const task=(kind,at)=>({kind,active:true,at,points:[],landmarks:[[{}]],delegate:"GPU"});
  async function send(now,tasks,reset=false){
    tracker.detectSources({},now,"flow");await turn();
    const id=f.messages.at(-1).data.id;
    f.worker.onmessage({data:{type:"result",id,epoch:0,tasks,reset}});
  }
  await send(0,[task("hand",0),task("face",0)]);
  const face=tracker.diagnostics(0).face;
  await send(50,[task("hand",50)]);
  assert.equal(tracker.diagnostics(50).face,face);
  tracker.detectSources({},100,"flow");await turn();
  const id=f.messages.at(-1).data.id;
  f.worker.onmessage({data:{type:"recovering",id}});
  assert.equal(tracker.pending.timeout,15000);assert.deepEqual(tracker.tasks,[]);
  f.worker.onmessage({data:{type:"result",id,epoch:0,reset:true,tasks:[{...task("hand",150),delegate:"CPU"}]}});
  assert.equal(tracker.backend,"CPU");assert.equal(tracker.tasks.length,1);tracker.close();
});

test("health check detects fatal messages and timeouts without a new capture",async()=>{
  const f=fake();f.tracker.detectSources({},0,"flow");await turn();
  assert.doesNotThrow(()=>f.tracker.checkHealth(3000));
  assert.throws(()=>f.tracker.checkHealth(3001),/timed out/);
  f.worker.onmessage({data:{type:"fatal"}});
  assert.throws(()=>f.tracker.checkHealth(1),/unavailable/);
  assert.equal(f.messages.length,1);f.tracker.close();
});

test("CPU bitmap scaling preserves aspect and GPU retains original frame",()=>{
  assert.deepEqual(captureOptions({videoWidth:640,videoHeight:480},"CPU"),{resizeWidth:480,resizeHeight:360,resizeQuality:"low"});
  assert.deepEqual(captureOptions({width:480,height:640},"GPU/CPU"),{resizeWidth:360,resizeHeight:480,resizeQuality:"low"});
  assert.equal(captureOptions({width:640,height:480},"GPU"),undefined);
  assert.equal(captureOptions({width:320,height:240},"CPU"),undefined);
});
test("worker freshness is based on the original observation, not the last missing result",async()=>{
  const f=fake(),t=f.tracker;
  t.detectSources({},100,"flow");await turn();
  const id=f.messages[0].data.id;
  const task={kind:"hand",active:true,at:100,observedAt:0,missing:true,points:[{x:.3,y:.4,weight:1,kind:"hand",active:true}],landmarks:[[{}]],delegate:"CPU",costMs:12};
  f.worker.onmessage({data:{type:"result",id,epoch:0,tasks:[task]}});
  assert.equal(t.status(100).hand.held,true);assert.equal(t.inferenceCost,12);
  assert.ok(t.sources(150,"flow").length);
  assert.deepEqual(t.sources(151,"flow"),[]);
  assert.deepEqual(t.diagnostics(151),{});
  t.close();
});

test("preferred tracker retries CPU worker before synchronous fallback",async()=>{
  const attempts=[],cpu={executionMode:"worker",backend:"CPU"};
  const tracker=await loadPreferredTracker(()=>false,{
    workerAvailable:true,guard(){},workerLoader:async(c,options)=>{
      attempts.push(options?.preferGPU??true);
      if(!options)throw Error("GPU startup failed");
      return cpu;
    },mainLoader(){throw Error("must not fall back to UI");}
  });
  assert.equal(tracker,cpu);assert.deepEqual(attempts,[true,false]);
  const main={};
  const fallback=await loadPreferredTracker(()=>false,{
    workerAvailable:true,guard(){},workerLoader:async()=>{throw Error("worker unavailable");},mainLoader:async()=>main
  });
  assert.equal(fallback.executionMode,"main");assert.equal(fallback.backend,"CPU");
});

test("worker default attraction ignores non-hand observations independently of diagnostics",()=>{
  const {tracker:t}=fake();
  const task=(kind,channel)=>({kind,active:true,at:0,points:[{x:.4,y:.3,weight:1.8,kind:channel,active:true}],landmarks:[[{}]]});
  t.tasks=[task("face","head"),task("pose","body")];
  assert.deepEqual(t.sources(0,"attraction"),[]);
  t.tasks.push(task("hand","hand"));
  const expected=[{x:.4,y:.3,active:true,channel:"hand",weight:1}];
  assert.deepEqual(t.sources(0,"attraction"),expected);
  t.setDiagnostics(false);assert.deepEqual(t.sources(0,"attraction"),expected);
  t.close();
});

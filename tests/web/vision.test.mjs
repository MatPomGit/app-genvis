import test from "node:test";
import assert from "node:assert/strict";
import {faceSources,poseSources,silhouetteSources,fuseSources,VisionTracker,loadVisionTracker} from "../../src/web/vision.mjs";
import {CameraController} from "../../src/web/hands.mjs";
import {ParticleEngine,SourceSmoother} from "../../src/web/particles.mjs";
const face=Array.from({length:478},()=>({x:0.4,y:0.4}));
face[468]={x:0.3,y:0.35};face[473]={x:0.5,y:0.36};
const pose=Array.from({length:33},()=>({x:0.4,y:0.6,visibility:1}));
test("face yields independent head and two iris centers, not gaze coordinates",()=>{
  const result=faceSources({faceLandmarks:[face]});
  assert.deepEqual(result.map(p=>p.kind),["head","eye","eye"]);
  assert.equal(result[1].x,0.7);assert.equal(result[2].x,0.5);
  assert.deepEqual(faceSources({faceLandmarks:[]}),[]);
});
test("pose confidence and coarse silhouette",()=>{
  assert.equal(poseSources({landmarks:[pose]}).length,8);
  assert.deepEqual(poseSources({landmarks:[pose.map(p=>({...p,visibility:0.1}))]}),[]);
  assert.equal(silhouetteSources({width:8,height:8,getAsFloat32Array:()=>new Float32Array(64).fill(1)}).length,6);
  assert.deepEqual(silhouetteSources({width:8,height:8,getAsFloat32Array:()=>new Float32Array(64)}),[]);
});
test("automatic selection uses effect, avoids duplicate head, limits total force",()=>{
  const groups={face:faceSources({faceLandmarks:[face]}),pose:poseSources({landmarks:[pose]}),hand:[{x:0.1,y:0.2,weight:1.8,kind:"hand",active:true}]};
  const a=fuseSources(groups,"vortex"),b=fuseSources(groups,"flow");
  assert.equal(a.length,11);assert.notDeepEqual(a,b);
  assert.ok(a.reduce((s,p)=>s+p.weight,0)<=4.000001);
  assert.ok(a.every(p=>!("kind" in p)));
  assert.equal(fuseSources({pose:groups.pose},"flow").length,8);
  assert.deepEqual(fuseSources({}),[]);
});
test("round robin uses one detector per call, expires stale data and isolates failure",()=>{
  let calls=0,closed=0;
  const detector=result=>({detectForVideo(){calls++;return result;},close(){closed++;}});
  const tracker=new VisionTracker({hand:detector({landmarks:[]}),face:detector({faceLandmarks:[face]}),pose:{detectForVideo(v,t,cb){calls++;cb({landmarks:[pose]});},close(){closed++;}}});
  const video={currentTime:1,videoWidth:640,videoHeight:480};
  assert.deepEqual(tracker.detectSources(video,0,"flow"),[]);
  video.currentTime++;assert.equal(tracker.detectSources(video,40,"flow").length,3);
  video.currentTime++;assert.equal(tracker.detectSources(video,80,"flow").length,10);
  assert.equal(calls,3);
  tracker.tasks[0].detector.detectForVideo=()=>{throw Error("synthetic")};
  video.currentTime++;assert.equal(tracker.detectSources(video,120,"flow").length,10);
  assert.equal(closed,1);
  // No new frame for either remaining task, so stale points expire.
  tracker.tasks.forEach(t=>{t.frame=video.currentTime});
  assert.deepEqual(tracker.detectSources(video,500,"flow"),[]);
  tracker.close();assert.equal(closed,3);
});

test("cooperative cancellation closes partial models and skips remaining loads",async()=>{
  let cancelled=false,closed=0,loads=0;
  const Model={async createFromOptions(){loads++;cancelled=true;return {close(){closed++;}};}};
  const tracker=await loadVisionTracker(()=>cancelled,async()=>({
    api:{HandLandmarker:Model,FaceLandmarker:Model,PoseLandmarker:Model},
    vision:{},root:new URL("https://example.invalid/vendor/")
  }));
  assert.equal(tracker,null);assert.equal(loads,1);assert.equal(closed,1);
});
test("cached observations are reweighted and expire without inference",()=>{
  const tracker=new VisionTracker({face:{detectForVideo(){return {faceLandmarks:[face]};},close(){}}});
  const video={currentTime:1};
  const a=tracker.detectSources(video,0,"flow");
  assert.notDeepEqual(a,tracker.sources(1,"vortex"));
  assert.deepEqual(tracker.sources(351,"flow"),[]);
  assert.equal(tracker.degraded,true);tracker.close();
});

test("diagnostics retain fresh valid geometry across brief loss and clear on expiry, disable, close",()=>{
  let result={faceLandmarks:[face]};
  const tracker=new VisionTracker({face:{detectForVideo(){return result;},close(){}}});
  const video={currentTime:1};
  tracker.detectSources(video,0,"flow");
  assert.equal(tracker.diagnostics(0).face[0].length,478);
  assert.equal(tracker.diagnostics(0).face[0][468].x,0.7);
  assert.deepEqual(tracker.diagnostics(351),{});
  result={faceLandmarks:[]};video.currentTime++;
  tracker.detectSources(video,100,"flow");
  assert.equal(tracker.diagnostics(100).face.length,1);
  assert.equal(tracker.status(100).face.held,true);
  assert.equal(tracker.status(151).face.detected,false);
  assert.deepEqual(tracker.diagnostics(151),{});
  result={faceLandmarks:[face]};video.currentTime++;
  tracker.detectSources(video,200,"flow");
  tracker.setDiagnostics(false);assert.deepEqual(tracker.diagnostics(200),{});
  assert.equal(tracker.tasks[0].landmarks.length,0);
  tracker.setDiagnostics(true);video.currentTime++;
  assert.equal(tracker.detectSources(video,300,"flow").length,3);
  assert.equal(tracker.diagnostics(300).face.length,1);
  tracker.close();assert.deepEqual(tracker.diagnostics(300),{});
});

test("GPU startup probes and falls back per model on actual execution failure",async()=>{
  const previous=globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas=class{getContext(){return {fillRect(){}};}};
  let closed=0;
  const calls=[];
  function model(kind){
    return {async createFromOptions(v,options){
      const delegate=options.baseOptions.delegate;calls.push([kind,delegate]);
      return {detectForVideo(){if(kind==="face"&&delegate==="GPU")throw Error("GPU probe failed");},close(){closed++;}};
    }};
  }
  try{
    const tracker=await loadVisionTracker(()=>false,async()=>({
      api:{HandLandmarker:model("hand"),FaceLandmarker:model("face"),PoseLandmarker:model("pose")},
      vision:{},root:new URL("https://example.invalid/vendor/")
    }),{preferGPU:true});
    assert.deepEqual(calls,[["hand","GPU"],["face","GPU"],["face","CPU"],["pose","GPU"]]);
    assert.deepEqual(tracker.tasks.map(t=>t.delegate),["GPU","CPU","GPU"]);
    assert.equal(closed,1);tracker.close();assert.equal(closed,4);
  }finally{if(previous===undefined)delete globalThis.OffscreenCanvas;else globalThis.OffscreenCanvas=previous;}
});

test("automatic light painting and particle hands use live fingertip geometry with fallback",()=>{
  const palm={x:.4,y:.4,weight:1.3,kind:"hand",active:true,pinched:false,tips:Array.from({length:6},(_,i)=>({x:.4+i*.02,y:.4-i*.03}))};
  const face=faceSources({faceLandmarks:[Array.from({length:478},()=>({x:.5,y:.5}))]});
  const light=fuseSources({hand:[palm],face},"light-painting");
  assert.equal(light.length,1);assert.equal(light[0].x,palm.tips[2].x);
  assert.ok(fuseSources({hand:[{...palm,pinched:true}]},"light-painting")[0].weight>light[0].weight);
  const shape=fuseSources({hand:[palm],face},"particle-hands");
  assert.equal(shape.length,7);assert.ok(shape.every(p=>p.channel==="hand"));
  assert.ok(shape.reduce((s,p)=>s+p.weight,0)<=4.000001);
  for(const effect of ["gravity","light-painting","particle-hands"])assert.equal(fuseSources({face},effect).length,3);
  assert.deepEqual(fuseSources({hand:[{...palm,active:false}]},"particle-hands"),[]);
});

test("vision hand pinch expires before reacquisition after model TTL",()=>{
  let ratio=.2;
  const detector={detectForVideo(){
    const points=Array.from({length:21},(_,i)=>({x:.3+(i===9?.1:0),y:.4}));
    points[8]={x:points[4].x+ratio*.1,y:points[4].y};
    return {landmarks:[points]};
  },close(){}};
  const tracker=new VisionTracker({hand:detector});
  const video={currentTime:1,width:640,height:480};
  tracker.detectSources(video,100,"light-painting");
  assert.equal(tracker.tasks[0].points[0].pinched,true);
  ratio=.45;video.currentTime++;
  tracker.detectSources(video,160,"light-painting");
  assert.equal(tracker.tasks[0].points[0].pinched,true);
  assert.deepEqual(tracker.sources(511,"light-painting"),[]);
  video.currentTime++;tracker.detectSources(video,700,"light-painting");
  assert.equal(tracker.tasks[0].points[0].pinched,false);
  tracker.close();
});

test("misses never refresh observation time and all sources expire at the original deadline",()=>{
  let result={faceLandmarks:[face]};
  const tracker=new VisionTracker({face:{detectForVideo(){return result;},close(){}}});
  const video={currentTime:1};
  tracker.detectSources(video,0,"flow");
  result={faceLandmarks:[]};video.currentTime++;
  assert.equal(tracker.detectSources(video,100,"flow").length,3);
  assert.equal(tracker.status(100).face.age,100);
  video.currentTime++;assert.deepEqual(tracker.detectSources(video,200,"flow"),[]);
  assert.equal(tracker.status(200).face.detected,false);
  tracker.close();
});
test("CPU pose skips expensive segmentation by default; full-mask research option remains explicit",async()=>{
  const flags=[];
  const Model={async createFromOptions(v,o){if("outputSegmentationMasks" in o)flags.push(o.outputSegmentationMasks);return {close(){}};}};
  const load=async()=>({api:{HandLandmarker:Model,FaceLandmarker:Model,PoseLandmarker:Model},vision:{},root:new URL("https://example.invalid/vendor/")});
  const a=await loadVisionTracker(()=>false,load);a.close();
  const b=await loadVisionTracker(()=>false,load,{cpuSegmentation:true});b.close();
  assert.deepEqual(flags,[false,true]);
});

test("default attraction accepts only hands with cursor weight, never face or pose fallback",()=>{
  const hand={x:.2,y:.6,weight:1.8,kind:"hand",active:true};
  const other={face:faceSources({faceLandmarks:[face]}),pose:poseSources({landmarks:[pose]}),silhouette:[{x:.5,y:.5,weight:1,kind:"silhouette",active:true}]};
  assert.deepEqual(fuseSources(other),[]);
  assert.deepEqual(fuseSources({...other,hand:[hand,{...hand,x:.8}]}),[{x:.2,y:.6,active:true,channel:"hand",weight:1},{x:.8,y:.6,active:true,channel:"hand",weight:1}]);
  assert.deepEqual(fuseSources({...other,hand:[{...hand,active:false}]}),[]);
});

test("camera attraction matches cursor physics and ignores face and pose with or without diagnostics",async()=>{
  let landmarks=[];
  const tracker=new VisionTracker({
    hand:{detectForVideo:()=>({landmarks}),close(){}},
    face:{detectForVideo:()=>({faceLandmarks:[face]}),close(){}},
    pose:{detectForVideo(v,t,cb){cb({landmarks:[pose]});},close(){}}
  });
  const video={currentTime:0,readyState:2,videoWidth:640,videoHeight:480,pause(){},async play(){}};
  const camera=new CameraController({video,requestStream:async()=>({getTracks:()=>[]}),createDetector:async()=>tracker,clock:()=>0});
  await camera.start();
  try{
    assert.equal(camera.state,"active");
    tracker.setDiagnostics(false);
    const sample=now=>{video.currentTime++;return camera.sample(now,640,480,"attraction");};
    assert.deepEqual(sample(0),[]);
    assert.deepEqual(sample(60),[]);
    assert.deepEqual(sample(120),[]);
    assert.ok(camera.cachedSources(120,640,480,"flow").length>0);
    const idle=new ParticleEngine(640,480,200,42);
    idle.stepTracked(1/60,camera.cachedSources(120,640,480,"attraction"),"attraction");
    assert.equal(idle.tracking,false);

    landmarks=[Array.from({length:21},(_,i)=>({x:.25+(i===9?.1:0),y:.5,z:0}))];
    const hand=sample(180);
    assert.equal(hand.length,1);assert.equal(hand[0].weight,1);
    assert.deepEqual(tracker.diagnostics(180),{});
    tracker.setDiagnostics(true);
    assert.deepEqual(camera.cachedSources(180,640,480,"attraction"),hand);
    const cameraEngine=new ParticleEngine(640,480,200,42),cursorEngine=new ParticleEngine(640,480,200,42);
    const smoother=new SourceSmoother(),dt=1/60,span=Math.hypot(640,480);
    const cursor={x:hand[0].x,y:hand[0].y,active:true};
    for(let i=0;i<30;i++){
      cameraEngine.stepTracked(dt,smoother.update(hand,dt,span),"attraction");
      cursorEngine.stepTracked(dt,[cursor],"attraction");
    }
    assert.equal(cameraEngine.tracking,true);
    assert.deepEqual(cameraEngine.particles,cursorEngine.particles);
    sample(240);sample(300);
    landmarks=[];
    assert.deepEqual(sample(360),[]);
    assert.ok(camera.cachedSources(360,640,480,"flow").length>0);
    cameraEngine.stepTracked(dt,smoother.update([],dt,span),"attraction");
    assert.equal(cameraEngine.tracking,false);
  }finally{camera.stop();}
});

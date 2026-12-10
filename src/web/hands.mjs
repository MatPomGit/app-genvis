/** Map MediaPipe coordinates to mirrored, normalized interaction space. */
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const palm=[0,5,9,13,17];
const dist=(a,b,aspect)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
export function handSources(landmarks,aspect=1){
  if(!Array.isArray(landmarks))return [];
  aspect=Number.isFinite(aspect)&&aspect>0?aspect:1;
  return landmarks.slice(0,2).flatMap(points=>{
    if(!Array.isArray(points)||points.length!==21||!points.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)))return [];
    const x=1-palm.reduce((s,i)=>s+points[i].x,0)/palm.length;
    const y=palm.reduce((s,i)=>s+points[i].y,0)/palm.length;
    const scale=dist(points[0],points[9],aspect);
    const pinch=scale>0.0001?clamp(dist(points[4],points[8],aspect)/scale,0,2):1;
    const tips=[0,4,8,12,16,20].map(i=>({x:clamp(1-points[i].x,0,1),y:clamp(points[i].y,0,1)}));
    return [{x:clamp(x,0,1),y:clamp(y,0,1),weight:1+0.8*(1-clamp(pinch,0,1)),active:true,pinchRatio:pinch,tips}];
  });
}
/** Pinch hysteresis; spatial matching is temporary, not person/hand identification. */
export class HandGestureTracker {
  constructor(){this.previous=[];}
  update(landmarks,aspect=1){
    const remaining=this.previous.slice();
    const next=handSources(landmarks,aspect).map(p=>{
      let match=-1,distance=0.25;
      for(let i=0;i<remaining.length;i++){
        const d=Math.hypot(p.x-remaining[i].x,p.y-remaining[i].y);
        if(d<distance){distance=d;match=i;}
      }
      const old=match>=0?remaining.splice(match,1)[0]:null;
      return {...p,pinched:p.pinchRatio<(old?.pinched?0.55:0.35)};
    });
    this.previous=next;return next;
  }
  reset(){this.previous=[];}
}
const telemetryOrigin="https://odml.pa.googleapis.com";
// Page-scoped defense in depth. CSP remains the independent network boundary.
export function guardVisionFetch(nativeFetch,base){
  return function(input,init){
    let origin;
    try{
      const value=input!==null&&typeof input==="object"&&typeof input.url==="string"?input.url:input;
      origin=new URL(value,base).origin;
    }catch{/* Preserve the native fetch handling of malformed inputs. */}
    if(origin===telemetryOrigin)return Promise.reject(new TypeError("MediaPipe usage logging blocked by GenVis"));
    return Reflect.apply(nativeFetch,this,arguments);
  };
}
let fetchGuardInstalled=false;
export function installVisionFetchGuard(){
  if(fetchGuardInstalled)return;
  globalThis.fetch=guardVisionFetch(globalThis.fetch,globalThis.location.href);
  fetchGuardInstalled=true;
}
export async function loadVisionTasks(){
  installVisionFetchGuard();
  const root=new URL("./vendor/",import.meta.url);
  const api=await import(new URL("vision_bundle.mjs",root).href);
  const vision=await api.FilesetResolver.forVisionTasks(new URL("wasm/",root).href.replace(/\/$/,""));
  return {api,vision,root};
}
export async function loadHandLandmarker(){
  const {api:{HandLandmarker},vision,root}=await loadVisionTasks();
  return HandLandmarker.createFromOptions(vision,{
    baseOptions:{modelAssetPath:new URL("hand_landmarker.task",root).href,delegate:"CPU"},
    runningMode:"VIDEO",numHands:2,minHandDetectionConfidence:0.5,
    minHandPresenceConfidence:0.5,minTrackingConfidence:0.5
  });
}
/** Bound synchronous inference work without disabling any model.
 * Slow calls increase spacing immediately; cheap calls recover gradually.
 */
export function inferenceInterval(previous,cost){
  const elapsed=Number.isFinite(cost)?Math.max(0,cost):0;
  return Math.min(100,Math.max(50,elapsed*3,previous*0.9));
}
export class CameraController{
  constructor({video,requestStream,createDetector=loadHandLandmarker,onState=()=>{},clock=()=>performance.now()}){
    Object.assign(this,{video,requestStream,createDetector,onState,clock});
    this.initializing=Promise.resolve();this.generation=0;this.state="idle";this.stream=null;this.detector=null;
    this.gestures=new HandGestureTracker();
    this.hands=[];this.lastFrame=-1;this.lastInference=-Infinity;this.inferenceInterval=50;
  }
  setState(state,message=""){this.state=state;this.onState(state,message);}
  release(){
    const stream=this.stream,detector=this.detector;
    this.stream=null;this.detector=null;this.hands=[];this.gestures.reset();
    this.lastFrame=-1;this.lastInference=-Infinity;this.activeMessage=null;this.inferenceInterval=50;
    if(stream)for(const track of stream.getTracks())track.stop();
    this.video.pause();this.video.srcObject=null;
    try{detector?.close();}catch{/* camera already released */}
  }
  stop(message=""){++this.generation;this.release();this.setState("idle",message);}
  async start(){
    if(this.state==="starting"||this.state==="active")return;
    const token=++this.generation;
    this.setState("starting","Przygotowanie kamery…");
    try{
      const cancelled=()=>token!==this.generation;
      const pending=this.initializing.then(()=>cancelled()?null:this.createDetector(cancelled));
      // Serialize initialization, even if an earlier click was cancelled.
      this.initializing=pending.then(()=>{},()=>{});
      const detector=await pending;
      if(cancelled()){detector?.close();return;}
      if(!detector)throw Error("No detector available");
      this.detector=detector;
      this.setState("starting","Oczekiwanie na zgodę na kamerę…");
      const small=detector.executionMode==="main";
      const stream=await this.requestStream({audio:false,video:{width:{ideal:small?480:640},height:{ideal:small?360:480},frameRate:{ideal:30},facingMode:"user"}});
      if(token!==this.generation){for(const track of stream.getTracks())track.stop();return;}
      this.stream=stream;
      for(const track of stream.getTracks())track.addEventListener("ended",()=>{
        if(token===this.generation)this.stop("Kamera odłączona · tryb kursora");
      },{once:true});
      if(stream.getTracks().some(track=>track.readyState==="ended")){
        this.stop("Kamera odłączona · tryb kursora");return;
      }
      this.video.srcObject=stream;
      await this.video.play();
      if(token!==this.generation)return;
      this.setState("active",this.detector.degraded?"Kamera aktywna · tryb ograniczony":"Kamera aktywna");
    }catch(error){
      if(token!==this.generation)return;
      this.release();
      const denied=error?.name==="NotAllowedError"||error?.name==="PermissionDeniedError";
      this.setState("error",denied?"Brak zgody na kamerę · tryb kursora":"Kamera niedostępna · tryb kursora");
    }
  }
  diagnostics(now){
    if(this.state!=="active"||!Number.isFinite(now)||now<this.lastInference||now-this.lastInference>250)return {};
    return this.detector?.diagnostics?.(now)??{};
  }
  trackingStatus(now){
    const fresh=this.state==="active"&&Number.isFinite(now)&&now>=this.lastInference&&now-this.lastInference<=250;
    return this.detector?.status?.(fresh?now:Infinity)??{};
  }
  sample(now,width,height,effect="attraction"){
    if(this.state!=="active"||!Number.isFinite(now)||now<0||now<this.lastInference)return [];
    // Check worker health even when the video has stopped producing frames.
    try{this.detector?.checkHealth?.(now);}
    catch{this.stop("Błąd śledzenia · tryb kursora");return [];}
    if(now-this.lastInference>250){this.hands=[];this.gestures.reset();}
    if(this.video.readyState>=2&&Number.isFinite(this.video.currentTime)&&this.video.currentTime!==this.lastFrame&&!this.detector.pending&&now-this.lastInference>=(this.detector.detectSources?this.inferenceInterval:1000/20)){
      this.lastFrame=this.video.currentTime;
      try{
        if(this.detector.detectSources){
          const started=this.clock();
          this.hands=this.detector.detectSources(this.video,now,effect);
          this.inferenceInterval=this.detector.executionMode==="worker"?50:inferenceInterval(this.inferenceInterval,this.clock()-started);
          const message=this.detector.degraded?"Kamera aktywna · tryb ograniczony":"Kamera aktywna";
          if(this.activeMessage!==message){this.activeMessage=message;this.setState("active",message);}
        }else{
          const result=this.detector.detectForVideo(this.video,now);
          this.hands=this.gestures.update(result.landmarks,this.video.videoWidth/this.video.videoHeight);
        }
        this.lastInference=now;
      }catch{this.stop("Błąd śledzenia · tryb kursora");return [];}
    }
    return this.cachedSources(now,width,height,effect);
  }
  // Read only: reuse the same fresh model observations for each active force field.
  cachedSources(now,width,height,effect="attraction"){
    if(this.state!=="active"||!Number.isFinite(now)||now<this.lastInference||now-this.lastInference>250)return [];
    const points=this.detector?.sources?this.detector.sources(now,effect):this.hands;
    return points.map(p=>({...p,x:p.x*width,y:p.y*height}));
  }
}

/** Autostart only once on initial visible page; explicit user actions remain separate. */
export function shouldAutoStartCamera({paused,hidden,search=""}){
  return !paused&&!hidden&&new URLSearchParams(search).get("camera")!=="off";
}

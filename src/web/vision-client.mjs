import {fuseSources,loadVisionTracker,freshObservation,observationStatus} from "./vision.mjs";
import {installVisionFetchGuard} from "./hands.mjs";

/** CPU inference receives an aspect-preserving smaller bitmap. */
export function captureOptions(video,backend){
  const width=video.videoWidth??video.width,height=video.videoHeight??video.height;
  if(backend==="GPU"||!(width>0&&height>0)||Math.max(width,height)<=480)return undefined;
  const scale=480/Math.max(width,height);
  return {resizeWidth:Math.max(1,Math.round(width*scale)),resizeHeight:Math.max(1,Math.round(height*scale)),resizeQuality:"low"};
}
/** Drop frames while busy; render never awaits a detector or an ImageBitmap. */
export class WorkerVisionTracker{
  constructor(worker,models,capture=(video,options)=>options?createImageBitmap(video,options):createImageBitmap(video)){
    this.worker=worker;this.capture=capture;this.models=models;this.tasks=[];
    this.executionMode="worker";this.closed=false;this.failed=false;this.pending=null;
    this.serial=0;this.completed=0;this.responseMs=null;this.diagnosticsEnabled=true;this.epoch=0;this.captureFailures=0;
    worker.onmessage=({data})=>{
      if(this.closed)return;
      if(data.type==="fatal"){this.failed=true;return;}
      if(data.id!==this.pending?.id)return;
      if(data.type==="recovering"){
        this.pending.timeout=15000;this.tasks=[];return;
      }
      if(data.type!=="result")return;
      this.responseMs=Math.max(0,performance.now()-this.pending.now);
      this.pending=null;this.completed++;this.captureFailures=0;
      if(data.reset){this.tasks=[];this.models=data.tasks.map(t=>({kind:t.kind,delegate:t.delegate}));}
      for(const task of data.tasks){
        const value={...task,landmarks:this.diagnosticsEnabled&&data.epoch===this.epoch?task.landmarks:[]};
        const index=this.tasks.findIndex(t=>t.kind===task.kind);
        if(index<0)this.tasks.push(value);else this.tasks[index]=value;
      }
    };
    worker.onerror=()=>{this.failed=true;};
    worker.onmessageerror=()=>{this.failed=true;};
  }
  get currentModels(){return this.models.map(m=>this.tasks.find(t=>t.kind===m.kind)??{...m,active:true});}
  get degraded(){return this.currentModels.filter(t=>t.active).length<3;}
  get sampledModels(){return this.tasks.filter(t=>t.active&&Number.isFinite(t.at)).length;}
  get backend(){
    const models=this.currentModels.filter(t=>t.active);
    const labels=new Set(models.map(t=>t.delegate));
    return labels.size>1?"GPU/CPU":labels.has("GPU")?"GPU":"CPU";
  }
  checkHealth(now){
    if(this.closed||this.failed)throw Error("Vision worker unavailable");
    if(this.pending&&now-this.pending.now>(this.pending.timeout??3000))throw Error("Vision worker timed out");
  }
  detectSources(video,now,effect){
    this.checkHealth(now);
    if(!this.pending){
      const job={id:++this.serial,now,epoch:this.epoch,diagnostics:this.diagnosticsEnabled};
      this.pending=job;
      Promise.resolve().then(()=>this.closed?null:this.capture(video,captureOptions(video,this.backend))).then(bitmap=>{
        if(!bitmap){this.captureFailed(job);return;}
        if(this.closed||this.pending!==job){bitmap.close();return;}
        try{this.worker.postMessage({type:"frame",...job,bitmap},[bitmap]);}
        catch{bitmap.close();this.failed=true;}
      }).catch(()=>this.captureFailed(job));
    }
    return this.sources(now,effect);
  }
  captureFailed(job){
    if(this.closed||this.pending!==job)return;
    this.pending=null;
    if(++this.captureFailures>=3){this.failed=true;this.tasks=[];}
  }
  sources(now,effect){
    const groups={};
    for(const t of this.tasks)if(t.active&&freshObservation(t,now)){
      groups[t.kind]=t.points;
      if(t.kind==="pose")groups.silhouette=t.silhouette;
    }
    return fuseSources(groups,effect);
  }
  diagnostics(now){
    const groups={};
    if(this.diagnosticsEnabled)for(const t of this.tasks)if(t.active&&freshObservation(t,now))groups[t.kind]=t.landmarks;
    return groups;
  }
  status(now){return observationStatus(this.currentModels,now);}
  get inferenceCost(){const active=this.tasks.filter(t=>t.active);return active.reduce((s,t)=>s+(t.costMs??0),0)/Math.max(1,active.length);}
  setDiagnostics(enabled){
    enabled=!!enabled;
    if(enabled===this.diagnosticsEnabled)return;
    this.diagnosticsEnabled=enabled;this.epoch++;
    for(const t of this.tasks)t.landmarks=[];
  }
  close(){
    if(this.closed)return;
    this.closed=true;this.pending=null;this.tasks=[];this.models=[];
    this.worker.terminate();
  }
}

/** Blob workers inherit the creator's CSP, including connect-src, on static hosts.
 * Only a fixed, same-origin script URL is embedded; no user-controlled code.
 */
export function createCspWorker(){
  const script=new URL("./vision-worker.js",import.meta.url).href;
  const source="self.__genvisWorkerBase="+JSON.stringify(script)+";importScripts("+JSON.stringify(script)+");";
  const url=URL.createObjectURL(new Blob([source],{type:"text/javascript"}));
  try{return new Worker(url);}finally{URL.revokeObjectURL(url);}
}

export async function loadWorkerVisionTracker(cancelled=()=>false,{preferGPU=true,createWorker=createCspWorker}={}){
  if(cancelled())return null;
  const worker=createWorker();
  try{
    const models=await new Promise((resolve,reject)=>{
      const finish=(fn,value)=>{clearTimeout(timeout);clearInterval(poll);fn(value);};
      const timeout=setTimeout(()=>finish(reject,Error("Vision worker initialization timeout")),15000);
      const poll=setInterval(()=>{if(cancelled())finish(resolve,null);},100);
      worker.onerror=()=>finish(reject,Error("Vision worker initialization failed"));
      worker.onmessageerror=()=>finish(reject,Error("Vision worker message failed"));
      worker.onmessage=({data})=>{
        if(data.type==="ready")finish(resolve,data.models);
        else if(data.type==="fatal")finish(reject,Error("Vision worker models unavailable"));
      };
      try{worker.postMessage({type:"init",preferGPU});}
      catch(error){finish(reject,error);}
    });
    if(cancelled()||!models){worker.terminate();return null;}
    return new WorkerVisionTracker(worker,models);
  }catch(error){worker.terminate();throw error;}
}

export async function loadPreferredTracker(cancelled=()=>false,{
  workerAvailable=typeof Worker==="function"&&typeof createImageBitmap==="function",
  workerLoader=loadWorkerVisionTracker,mainLoader=loadVisionTracker,guard=installVisionFetchGuard
}={}){
  guard();
  if(workerAvailable){
    try{return await workerLoader(cancelled);}
    catch{
      if(cancelled())return null;
      // A GPU-related startup failure must not immediately move inference to the UI thread.
      try{return await workerLoader(cancelled,{preferGPU:false});}
      catch{/* Worker support failed twice; bounded synchronous fallback remains available. */}
    }
  }
  if(cancelled())return null;
  const tracker=await mainLoader(cancelled);
  if(tracker){tracker.executionMode="main";tracker.backend="CPU";tracker.fallbackReason="worker-unavailable";}
  return tracker;
}

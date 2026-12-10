/* Classic worker: permits the pinned WASM loader's importScripts path. */
"use strict";
let tracker,initializing=false,loadTracker,cpuRecoveryUsed=false;
const sent=new Map();
const base=self.__genvisWorkerBase??self.location.href;
// The blob bootstrap inherits CSP. These guards are additional defenses.
const origin=new URL(base).origin;
const absolute=value=>new URL(value,base).href;
const local=value=>{try{return new URL(value,base).origin===origin;}catch{return false;}};
const nativeFetch=self.fetch.bind(self);
self.fetch=(input,init)=>{
  const url=input&&typeof input==="object"&&typeof input.url==="string"?input.url:input;
  if(!local(url))return Promise.reject(new TypeError("GenVis worker external request blocked"));
  return nativeFetch(typeof input==="string"||input instanceof URL?absolute(input):input,{...init,redirect:"error"});
};
const nativeImport=self.importScripts.bind(self);
self.importScripts=(...urls)=>{
  if(!urls.every(local))throw new Error("GenVis worker external script blocked");
  return nativeImport(...urls.map(absolute));
};
if(self.XMLHttpRequest){
  const open=self.XMLHttpRequest.prototype.open;
  self.XMLHttpRequest.prototype.open=function(method,url,...rest){
    if(!local(url))throw new Error("GenVis worker external XHR blocked");
    return open.call(this,method,absolute(url),...rest);
  };
}
for(const name of ["WebSocket","EventSource","WebTransport","Worker","SharedWorker"]){
  if(name in self)self[name]=function(){throw new Error("GenVis worker network channel blocked");};
}
function preferGPU(){
  try{
    const gl=new OffscreenCanvas(1,1).getContext("webgl2");
    if(!gl)return false;
    const debug=gl.getExtension("WEBGL_debug_renderer_info");
    const renderer=gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/swiftshader|llvmpipe|software/i.test(String(renderer));
  }catch{return false;}
}
self.onmessage=async({data})=>{
  if(data.type==="init"&&!initializing&&!tracker){
    initializing=true;
    try{
      const {loadVisionTracker}=await import(new URL("./vision.mjs",base).href);
      loadTracker=loadVisionTracker;
      tracker=await loadTracker(()=>false,undefined,{preferGPU:data.preferGPU!==false&&preferGPU()});
      self.postMessage({type:"ready",models:tracker.tasks.map(t=>({kind:t.kind,delegate:t.delegate}))});
    }catch{self.postMessage({type:"fatal"});}
    finally{initializing=false;}
    return;
  }
  if(data.type!=="frame")return;
  const bitmap=data.bitmap;
  try{
    if(!tracker)throw Error("Worker not initialized");
    tracker.setDiagnostics(data.diagnostics);
    let error;
    try{tracker.detectSources(bitmap,data.now,"attraction",data.id);}catch(e){error=e;}
    let reset=false;
    if(!cpuRecoveryUsed&&tracker.tasks.some(t=>t.delegate==="GPU"&&!t.detector)){
      // One bounded CPU recovery per session, including failures after GPU startup.
      cpuRecoveryUsed=true;
      self.postMessage({type:"recovering",id:data.id});
      tracker.close();tracker=null;sent.clear();
      tracker=await loadTracker(()=>false,undefined,{preferGPU:false});
      tracker.setDiagnostics(data.diagnostics);reset=true;error=null;
    }
    if(error)throw error;
    // Transfer only changed model observations. Epoch changes synchronize visibility.
    const changed=[];
    for(const t of tracker.tasks){
      const signature=[t.at,!!t.detector,t.delegate,data.epoch].join(":");
      if(sent.get(t.kind)===signature)continue;
      sent.set(t.kind,signature);
      changed.push({kind:t.kind,active:!!t.detector,at:t.at,points:t.points,
        silhouette:t.silhouette,landmarks:t.landmarks,delegate:t.delegate,observedAt:t.observedAt,missing:t.missing,costMs:t.costMs});
    }
    self.postMessage({type:"result",id:data.id,epoch:data.epoch,reset,tasks:changed});
  }catch{self.postMessage({type:"fatal",id:data.id});}
  finally{bitmap?.close();}
};

/* Classic worker: permits the pinned WASM loader's importScripts path. */
"use strict";
let tracker,initializing=false;
// A worker does not necessarily inherit the document's CSP. Keep an independent
// same-origin boundary for the pinned SDK before importing any vendor code.
const origin=self.location.origin;
const local=value=>{try{return new URL(value,self.location.href).origin===origin;}catch{return false;}};
const nativeFetch=self.fetch.bind(self);
self.fetch=(input,init)=>{
  const url=input&&typeof input==="object"&&typeof input.url==="string"?input.url:input;
  if(!local(url))return Promise.reject(new TypeError("GenVis worker external request blocked"));
  return nativeFetch(input,{...init,redirect:"error"});
};
const nativeImport=self.importScripts.bind(self);
self.importScripts=(...urls)=>{
  if(!urls.every(local))throw new Error("GenVis worker external script blocked");
  return nativeImport(...urls);
};
if(self.XMLHttpRequest){
  const open=self.XMLHttpRequest.prototype.open;
  self.XMLHttpRequest.prototype.open=function(method,url,...rest){
    if(!local(url))throw new Error("GenVis worker external XHR blocked");
    return open.call(this,method,url,...rest);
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
      const {loadVisionTracker}=await import("./vision.mjs");
      tracker=await loadVisionTracker(()=>false,undefined,{preferGPU:data.preferGPU!==false&&preferGPU()});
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
    tracker.detectSources(bitmap,data.now,"attraction",data.id);
    // Only bounded point data and timestamps cross the return channel.
    self.postMessage({type:"result",id:data.id,epoch:data.epoch,tasks:tracker.tasks.map(t=>({
      kind:t.kind,active:!!t.detector,at:t.at,points:t.points,silhouette:t.silhouette,landmarks:t.landmarks,delegate:t.delegate
    }))});
  }catch{self.postMessage({type:"fatal",id:data.id});}
  finally{bitmap?.close();}
};

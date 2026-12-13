import {HandGestureTracker,loadVisionTasks} from "./hands.mjs";
import {diagnosticLandmarks} from "./diagnostics.mjs";

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
export const OBSERVATION_TTL=350;
export const LOSS_GRACE=150;
export function freshObservation(task,now){
  const at=task.observedAt??task.at;
  return Number.isFinite(at)&&now>=at&&now-at<=OBSERVATION_TTL&&
    (!task.missing||now-at<=LOSS_GRACE);
}
export function observationStatus(tasks,now){
  return Object.fromEntries(["hand","face","pose"].map(kind=>{
    const t=tasks.find(t=>t.kind===kind);
    const available=!!t&&(t.active??!!t.detector);
    const detected=available&&freshObservation(t,now)&&((t.points?.length??0)+(t.silhouette?.length??0)>0);
    return [kind,{available,detected:!!detected,held:!!detected&&!!t.missing,
      age:detected?Math.round(now-(t.observedAt??t.at)):null}];
  }));
}
function center(points,indices,weight,kind,minVisibility=0){
  const selected=indices.map(i=>points?.[i]);
  if(!selected.every(p=>valid(p)&&(p.visibility??1)>=minVisibility))return [];
  const x=1-selected.reduce((s,p)=>s+p.x,0)/selected.length;
  const y=selected.reduce((s,p)=>s+p.y,0)/selected.length;
  if(x<0||x>1||y<0||y>1)return [];
  return [{x,y,weight,kind,active:true}];
}
export function faceSources(result){
  const points=result?.faceLandmarks?.[0];
  if(!points||points.length<478)return [];
  return [
    ...center(points,[10,152,234,454],0.7,"head"),
    ...center(points,[468],0.22,"eye"),
    ...center(points,[473],0.22,"eye")
  ];
}
export function poseSources(result){
  const p=result?.landmarks?.[0];
  if(!p||p.length<33)return [];
  return [
    ...center(p,[11,12,23,24],0.8,"body",0.5),
    ...[11,12,13,14,25,26].flatMap(i=>center(p,[i],0.23,"body",0.5)),
    ...center(p,[0,7,8],0.45,"pose-head",0.5)
  ];
}
/** A bounded, coarse representation of visible foreground, not a stored image. */
export function silhouetteSources(mask){
  if(!mask||!Number.isInteger(mask.width)||!Number.isInteger(mask.height)||mask.width<1||mask.height<1)return [];
  const data=mask.getAsFloat32Array();
  const result=[];
  // Six regional centroids, calculated from an 18 x 24 sampling grid.
  for(let row=0;row<3;row++)for(let col=0;col<2;col++){
    let sx=0,sy=0,n=0;
    for(let j=0;j<8;j++)for(let i=0;i<9;i++){
      const x=(col*9+i+0.5)/18,y=(row*8+j+0.5)/24;
      const value=data[Math.floor(y*mask.height)*mask.width+Math.floor(x*mask.width)];
      if(value>=0.65){sx+=x;sy+=y;n++;}
    }
    if(n>=4)result.push({x:1-sx/n,y:sy/n,weight:0.23,kind:"silhouette",active:true});
  }
  return result;
}
const factors={
  attraction:{hand:1,head:0.75,eye:0.7,body:0.55,silhouette:0.45},
  repulsion:{hand:0.9,head:0.6,eye:0.4,body:0.8,silhouette:1.2},
  vortex:{hand:1,head:1.1,eye:1,body:0.6,silhouette:0.4},
  flow:{hand:0.65,head:0.75,eye:0.5,body:1.15,silhouette:1},
  gravity:{hand:0.9,head:0.7,eye:0.3,body:1.2,silhouette:0.8},
  "light-painting":{hand:1.3,head:0.8,eye:0.8,body:0.5,silhouette:0.3},
  "particle-hands":{hand:1.3,head:0.9,eye:0.5,body:0.9,silhouette:0.8},
  "particle-network":{hand:1,head:0.8,eye:0.5,body:1.1,silhouette:0.9}
};
/** Automatic, effect-dependent fusion; source labels never reach the UI. */
export function fuseSources(groups,effect="attraction"){
  const face=groups.face??[];
  const hands=(groups.hand??[]).filter(p=>p.active&&valid(p)&&Number.isFinite(p.weight)&&p.weight>0);
  if(effect==="attraction")return hands.map(p=>({x:p.x,y:p.y,active:true,channel:"hand",weight:1}));
  let items=[...hands,...face,...(groups.pose??[]).filter(p=>p.kind!=="pose-head"||!face.some(q=>q.kind==="head")),...(groups.silhouette??[])];
  if(hands.length&&effect==="particle-hands"){
    items=hands.flatMap(p=>p.tips?.length?[p,...p.tips].map(q=>({...q,weight:p.weight/(p.tips.length+1),kind:"hand",active:true})): [p]);
  }else if(hands.length&&effect==="light-painting"){
    items=hands.map(p=>({...p,...(p.tips?.[2]??{}),weight:p.pinched?1.8:0.65}));
  }
  const weights=factors[effect]??factors.attraction;
  const output=items.filter(p=>p.active&&valid(p)&&Number.isFinite(p.weight)&&p.weight>0)
    .map(p=>({x:p.x,y:p.y,active:true,channel:p.kind,weight:clamp(p.weight*(weights[p.kind==="pose-head"?"head":p.kind]??1),0,2)}));
  const sum=output.reduce((s,p)=>s+p.weight,0);
  const scale=sum>4?4/sum:1;
  return output.map(p=>({...p,weight:p.weight*scale}));
}
/** One synchronous inference per new frame; stale observations expire. */
export class VisionTracker{
  constructor(models){
    this.tasks=Object.entries(models).map(([kind,detector])=>({kind,detector,at:-Infinity,frame:-1,period:kind==="hand"?50:kind==="face"?100:125,points:[],silhouette:[],landmarks:[],observedAt:-Infinity,missing:false,costMs:0}));
    this.cursor=0;this.diagnosticsEnabled=true;this.gestures=new HandGestureTracker();
  }
  get degraded(){return this.tasks.filter(t=>t.detector).length<3;}
  detectSources(video,now,effect,frameId=video.currentTime){
    for(let i=0;i<this.tasks.length;i++){
      const index=(this.cursor+i)%this.tasks.length;
      const task=this.tasks[index];
      if(!task.detector||task.frame===frameId||now-task.at<task.period)continue;
      this.cursor=(index+1)%this.tasks.length;
      if(task.kind==="hand"&&now-task.at>350)this.gestures.reset();
      task.frame=frameId;task.at=now;
      const start=performance.now();
      let points=[],silhouette=[],landmarks=[];
      try{
        if(task.kind==="pose"){
          task.detector.detectForVideo(video,now,result=>{
            points=poseSources(result);
            if(this.diagnosticsEnabled)landmarks=diagnosticLandmarks("pose",result.landmarks);
            silhouette=silhouetteSources(result.segmentationMasks?.[0]);
          });
        }else{
          const result=task.detector.detectForVideo(video,now);
          if(this.diagnosticsEnabled)landmarks=diagnosticLandmarks(task.kind,task.kind==="face"?result.faceLandmarks:result.landmarks);
          points=task.kind==="hand"?this.gestures.update(result.landmarks,(video.videoWidth??video.width)/(video.videoHeight??video.height)).map(p=>({...p,kind:"hand"})):faceSources(result);
        }
        if(points.length||silhouette.length){
          task.points=points;task.silhouette=silhouette;task.landmarks=landmarks;
          task.observedAt=now;task.missing=false;
        }else{
          task.missing=true;
          if(!freshObservation(task,now)){
            task.points=[];task.silhouette=[];task.landmarks=[];
          }
        }
      }catch{
        task.points=[];task.silhouette=[];task.landmarks=[];
        if(task.kind==="hand")this.gestures.reset();
        try{task.detector.close();}catch{}
        task.detector=null;task.observedAt=-Infinity;task.missing=true;
      }finally{
        task.costMs=Math.round((performance.now()-start)*10)/10;
      }
      break;
    }
    if(!this.tasks.some(t=>t.detector))throw Error("No vision models available");
    return this.sources(now,effect);
  }
  sources(now,effect){
    const groups={};
    for(const t of this.tasks)if(t.detector&&freshObservation(t,now)){
      groups[t.kind]=t.points;
      if(t.kind==="pose")groups.silhouette=t.silhouette;
    }
    return fuseSources(groups,effect);
  }
  status(now){return observationStatus(this.tasks,now);}
  get inferenceCost(){return this.tasks.reduce((s,t)=>s+(t.detector?t.costMs:0),0)/Math.max(1,this.tasks.filter(t=>t.detector).length);}
  setDiagnostics(enabled){
    this.diagnosticsEnabled=!!enabled;
    if(!enabled)for(const t of this.tasks)t.landmarks=[];
  }
  diagnostics(now){
    const groups={};
    if(this.diagnosticsEnabled)for(const t of this.tasks){
      if(t.detector&&freshObservation(t,now))groups[t.kind]=t.landmarks;
    }
    return groups;
  }
  close(){
    this.gestures.reset();
    for(const t of this.tasks){
      try{t.detector?.close();}catch{}
      t.detector=null;t.points=[];t.silhouette=[];t.landmarks=[];
    }
  }
}

export async function loadVisionTracker(cancelled=()=>false,load=loadVisionTasks,{preferGPU=false,cpuSegmentation=false}={}){
  const {api,vision,root}=await load();
  if(cancelled())return null;
  const models={},delegates={};
  const specs=[
    ["hand",api.HandLandmarker,"hand_landmarker.task",{numHands:2}],
    ["face",api.FaceLandmarker,"face_landmarker.task",{numFaces:1,outputFaceBlendshapes:false,outputFacialTransformationMatrixes:false}],
    ["pose",api.PoseLandmarker,"pose_landmarker_lite.task",{numPoses:1,outputSegmentationMasks:true}]
  ];
  const release=()=>{for(const model of Object.values(models)){try{model.close();}catch{}}};
  for(const [kind,Model,file,options] of specs){
    if(cancelled()){release();return null;}
    for(const delegate of preferGPU?["GPU","CPU"]:["CPU"]){
      if(cancelled()){release();return null;}
      let model;
      try{
        const canvas=delegate==="GPU"?new OffscreenCanvas(1,1):undefined;
        model=await Model.createFromOptions(vision,{
          baseOptions:{modelAssetPath:new URL(file,root).href,delegate},
          runningMode:"VIDEO",...options,...(kind==="pose"&&delegate==="CPU"?{outputSegmentationMasks:cpuSegmentation}:{}),...(canvas?{canvas}:{})
        });
        if(delegate==="GPU"){
          // Check actual execution before selecting GPU, not just initialization.
          const probe=new OffscreenCanvas(32,32);
          probe.getContext("2d").fillRect(0,0,32,32);
          if(kind==="pose")model.detectForVideo(probe,0,()=>{});
          else model.detectForVideo(probe,0);
        }
        models[kind]=model;delegates[kind]=delegate;break;
      }catch{try{model?.close();}catch{}}
    }
    if(cancelled()){release();return null;}
  }
  if(!Object.keys(models).length)throw Error("No local vision models available");
  const tracker=new VisionTracker(models);
  for(const task of tracker.tasks)task.delegate=delegates[task.kind];
  return tracker;
}

/** Local diagnostic geometry, no image retention, network, or inference. */
const handEdges=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
const poseEdges=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[27,29],[29,31],[24,26],[26,28],[28,30],[30,32]];
const faceContours=[
  [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109,10],
  [33,160,158,133,153,144,33],[362,385,387,263,373,380,362],
  [61,40,37,0,267,270,291,321,314,17,84,91,61],
  [168,6,197,195,5,4,1,2],[469,470,471,472,469],[474,475,476,477,474]
];
const faceEdges=faceContours.flatMap(c=>c.slice(1).map((b,i)=>[c[i],b]));
const styles={hand:{color:"#5eead4",edges:handEdges},face:{color:"#fbbf24",edges:faceEdges},pose:{color:"#a78bfa",edges:poseEdges}};
const limits={hand:[2,21],face:[1,478],pose:[1,33]};

export function diagnosticLandmarks(kind,landmarks){
  const limit=limits[kind];
  if(!limit||!Array.isArray(landmarks))return [];
  const [maxGroups,count]=limit;
  return landmarks.slice(0,maxGroups).filter(p=>Array.isArray(p)&&p.length>=count)
    .map(group=>group.slice(0,count).map(p=>{
      if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y)||p.x<0||p.x>1||p.y<0||p.y>1||
         (kind==="pose"&&(p.visibility??1)<0.5))return null;
      return {x:1-p.x,y:p.y};
    })).filter(group=>group.some(Boolean));
}

/** Reject gross edge outliers in normalized image space; conservative visual filter,
 * not an anatomical or clinical validation. */
export function visibleEdges(kind,points){
  const edges=styles[kind]?.edges??[];
  const valid=edges.filter(([a,b])=>points[a]&&points[b]).map(([a,b])=>{
    const p=points[a],q=points[b];
    return {a,b,length:Math.hypot(p.x-q.x,p.y-q.y)};
  });
  const lengths=valid.map(e=>e.length).filter(x=>x>0).sort((a,b)=>a-b);
  const median=lengths.length?lengths[Math.floor(lengths.length/2)]:0;
  const ceiling=Math.min(kind==="pose"?.55:.35,Math.max(kind==="pose"?.12:.045,median*4));
  return valid.filter(e=>e.length<=ceiling).map(({a,b})=>[a,b]);
}
/** The overlay is cleared every draw, so stale marks never become particle trails. */
export function drawDiagnostics(ctx,width,height,groups,sources){
  ctx.clearRect(0,0,width,height);
  for(const kind of ["pose","face","hand"]){
    const style=styles[kind], skeletons=groups[kind]??[];
    ctx.strokeStyle=style.color;ctx.fillStyle=style.color;ctx.lineWidth=1.6;
    ctx.beginPath();
    const drawable=skeletons.map(points=>({points,edges:visibleEdges(kind,points)}));
    for(const {points,edges} of drawable)for(const [a,b] of edges){
      const p=points[a],q=points[b];if(!p||!q)continue;
      ctx.moveTo(p.x*width,p.y*height);ctx.lineTo(q.x*width,q.y*height);
    }
    ctx.stroke();
    ctx.beginPath();
    for(const {points,edges} of drawable){
      const connected=kind==="pose"?new Set(edges.flat()):null;
      for(let i=0;i<points.length;i++){
      const p=points[i];if(!p||(connected&&!connected.has(i)))continue;
      // Face contours already show the geometry; only iris centers need dots.
      if(kind==="face"&&i!==468&&i!==473)continue;
      const radius=kind==="face"?3:2;
      ctx.moveTo(p.x*width+radius,p.y*height);
      ctx.arc(p.x*width,p.y*height,radius,0,2*Math.PI);
      }
    }
    ctx.fill();
  }
  ctx.strokeStyle="#ffffff";ctx.lineWidth=2;
  ctx.beginPath();
  for(const p of sources){
    if(!p.active||!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
    const radius=5+3*Math.sqrt(Math.max(0,Math.min(2,p.weight??1)));
    ctx.moveTo(p.x+radius,p.y);ctx.arc(p.x,p.y,radius,0,2*Math.PI);
    ctx.moveTo(p.x-radius-3,p.y);ctx.lineTo(p.x+radius+3,p.y);
    ctx.moveTo(p.x,p.y-radius-3);ctx.lineTo(p.x,p.y+radius+3);
  }
  ctx.stroke();
}

/** Only repaint when the latest geometry, actual force markers or dimensions change. */
export class DiagnosticRenderer{
  constructor(ctx){this.ctx=ctx;this.previous=null;}
  reset(){this.previous=null;}
  draw(width,height,groups,sources){
    const old=this.previous;
    if(old&&old.width===width&&old.height===height&&
       ["hand","face","pose"].every(k=>old.groups[k]===groups[k])&&
       old.sources.length===sources.length&&sources.every((s,i)=>{
         const a=old.sources[i];
         return s.x===a.x&&s.y===a.y&&s.weight===a.weight&&s.active===a.active;
       }))return false;
    drawDiagnostics(this.ctx,width,height,groups,sources);
    this.previous={width,height,groups,sources};
    return true;
  }
}

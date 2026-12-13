"""Opt-in real MediaPipe initialization/inference; no physical webcam needed."""
from __future__ import annotations
import http.server
import os
import re
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading
import unittest
from urllib.parse import urlsplit

ROOT=Path(__file__).resolve().parents[1]


@unittest.skipUnless(os.environ.get("GENVIS_REAL_ASSETS")=="1","real assets not requested")
class MediaPipeAssetTests(unittest.TestCase):
    def test_real_model_on_synthetic_canvas(self):
        chrome=shutil.which("chromium") or shutil.which("google-chrome")
        self.assertIsNotNone(chrome)
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            app=root/"app-genvis"
            shutil.copytree(ROOT/"build/genvis-pages",app)
            # Optional locally approved positive controls, never committed or uploaded.
            fixtures = os.environ.get("GENVIS_POSITIVE_FIXTURES")
            if fixtures:
                for kind in ("hand", "face", "pose"):
                    source=Path(fixtures)/f"{kind}.jpg"
                    self.assertTrue(source.is_file(),f"missing {kind} positive fixture")
                    self.assertLessEqual(source.stat().st_size,8*1024*1024)
                    shutil.copyfile(source,app/f"positive-{kind}.jpg")
            # Derive the harness CSP from the application. Only the harness
            # may embed the unchanged same-origin application for DOM testing.
            html=(app/"index.html").read_text(encoding="utf-8")
            policy=re.search(r'<meta http-equiv="Content-Security-Policy" content="[^"]+">',html)
            self.assertIsNotNone(policy)
            self.assertNotIn("frame-src",policy.group(0))
            harness_policy=policy.group(0).replace('default-src \'none\';', "default-src 'none'; frame-src 'self';",1)
            self.assertNotEqual(harness_policy,policy.group(0))
            (app/"smoke.html").write_text(
                '<!doctype html><meta charset="utf-8">'+harness_policy+
                '<body data-result="pending" data-positive="'+("1" if fixtures else "0")+'" data-long-privacy="'+("1" if os.environ.get("GENVIS_LONG_PRIVACY")=="1" else "0")+'"><script type="module" src="./smoke.mjs"></script>',
                encoding="utf-8")
            (app/"smoke.mjs").write_text("""import {loadVisionTracker} from './vision.mjs';
import {CameraController} from './hands.mjs';
import {loadWorkerVisionTracker} from './vision-client.mjs';
import {drawDiagnostics} from './diagnostics.mjs';
try {
  if(!window.isSecureContext)throw Error("secure context required");
  const response=await fetch("./");
  if(!response.ok||!(await response.text()).includes("GenVis Studio"))throw Error("project root index missing");
  const wasm=await fetch("./vendor/wasm/vision_wasm_internal.wasm");
  if(!wasm.ok||!wasm.headers.get("content-type").includes("application/wasm"))throw Error("WASM MIME");
  // Native CSP test inside a blob worker, independent of production JS guards.
  const redirect=new URL('./__redirect',location.href).href;
  const probeCode=`
    const violations=[];
    self.addEventListener('securitypolicyviolation',e=>violations.push(e.effectiveDirective));
    (async()=>{
      let fetchBlocked=false,xhrBlocked=false,scriptBlocked=false;
      try{await fetch('https://genvis-test.invalid/direct');}catch{fetchBlocked=true;}
      xhrBlocked=await new Promise(resolve=>{
        const x=new XMLHttpRequest();x.open('GET',${JSON.stringify(redirect)});
        x.onload=()=>resolve(false);x.onerror=()=>resolve(true);x.send();
      });
      try{importScripts(${JSON.stringify(redirect)});}catch{scriptBlocked=true;}
      await new Promise(r=>setTimeout(r,200));
      postMessage({fetchBlocked,xhrBlocked,scriptBlocked,violations});
    })().catch(()=>postMessage({error:true}));
  `;
  const probeURL=URL.createObjectURL(new Blob([probeCode],{type:'text/javascript'}));
  const probeWorker=new Worker(probeURL);URL.revokeObjectURL(probeURL);
  let workerCsp;
  try{
    workerCsp=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('worker CSP probe timeout')),5000);
      probeWorker.onmessage=e=>{clearTimeout(timer);resolve(e.data);};
      probeWorker.onerror=()=>{clearTimeout(timer);reject(Error('worker CSP probe error'));};
    });
    if(!workerCsp.fetchBlocked||!workerCsp.xhrBlocked||!workerCsp.scriptBlocked||
      workerCsp.violations.filter(v=>v==='connect-src').length<2||
      !workerCsp.violations.some(v=>v.startsWith('script-src')))throw Error('worker CSP not enforced '+JSON.stringify(workerCsp));
  }finally{probeWorker.terminate();}
  const detector=await loadVisionTracker(()=>false,undefined,{cpuSegmentation:true});
  if(detector.tasks.length!==3)throw Error('not all three models loaded');
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=240;
  canvas.getContext('2d').fillRect(0,0,320,240);
  try {
    const timestamp=performance.now();
    for(let i=0;i<6;i++){
      canvas.currentTime=i;canvas.videoWidth=320;canvas.videoHeight=240;
      const result=detector.detectSources(canvas,timestamp+i*150,'flow');
      if(!Array.isArray(result)||result.length!==0)throw Error('unexpected blank-frame sources');
      if(detector.tasks.some(t=>!t.detector))throw Error('model inference failed');
    }
    if(detector.tasks.some(t=>!Number.isFinite(t.at)))throw Error('model not exercised');
    const blocked=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('missing CSP violation')),3000);
      document.addEventListener('securitypolicyviolation',event=>{
        if(event.effectiveDirective==='connect-src'&&event.blockedURI.includes('genvis-test.invalid')){
          clearTimeout(timer);resolve();
        }
      });
    });
    const request=fetch('https://genvis-test.invalid/probe').then(
      ()=>{throw Error('external request unexpectedly allowed')},
      ()=>{}
    );
    await Promise.all([blocked,request]);
    // Optional positive controls, using approved local images only.
    if(document.body.dataset.positive==='1'){
      for(const task of detector.tasks){
        const image=new Image();
        image.src='./positive-'+task.kind+'.jpg';
        await image.decode();
        const sample=document.createElement('canvas');
        const ratio=Math.min(1,640/Math.max(image.width,image.height));
        sample.width=Math.max(1,Math.round(image.width*ratio));
        sample.height=Math.max(1,Math.round(image.height*ratio));
        sample.getContext('2d').drawImage(image,0,0,sample.width,sample.height);
        let detected=false;
        const now=timestamp+2000;
        if(task.kind==='pose'){
          task.detector.detectForVideo(sample,now,result=>{
            detected=result.landmarks?.[0]?.length===33&&!!result.segmentationMasks?.[0];
          });
        }else{
          const result=task.detector.detectForVideo(sample,now);
          detected=task.kind==='hand'?result.landmarks?.[0]?.length===21:result.faceLandmarks?.[0]?.length>=478;
        }
        if(!detected)throw Error('positive control failed: '+task.kind);
      }
    }
  } finally {detector.close();}
  // Positive controls traverse the production worker and actual drawing function.
  let workerPositive='NOT_RUN';
  if(document.body.dataset.positive==='1'){
    const tracker=await loadWorkerVisionTracker(()=>false,{preferGPU:false});
    const frame=document.createElement('canvas');frame.width=320;frame.height=240;
    const overlay=document.createElement('canvas');overlay.width=320;overlay.height=240;
    const ctx=overlay.getContext('2d');
    try{
      for(const kind of ['hand','face','pose']){
        const image=new Image();image.src='./positive-'+kind+'.jpg';await image.decode();
        const ratio=Math.min(1,640/Math.max(image.width,image.height));
        frame.width=Math.max(1,Math.round(image.width*ratio));frame.height=Math.max(1,Math.round(image.height*ratio));
        frame.getContext('2d').drawImage(image,0,0,frame.width,frame.height);
        const start=performance.now();let found=false;
        while(performance.now()-start<6000){
          const now=performance.now();
          tracker.detectSources(frame,now,'flow');
          await new Promise(r=>setTimeout(r,80));
          const sample=performance.now(),groups=tracker.diagnostics(sample),sources=tracker.sources(sample,'flow');
          const observed=tracker.tasks.find(t=>t.kind===kind&&t.at>=start&&t.active);
          if(observed?.points.length&&groups[kind]?.length&&sources.length){
            drawDiagnostics(ctx,320,240,groups,sources.map(p=>({...p,x:p.x*320,y:p.y*240})));
            found=ctx.getImageData(0,0,320,240).data.some((v,i)=>i%4===3&&v>0);
            if(found)break;
          }
        }
        if(!found)throw Error('worker positive overlay failed: '+kind);
      }
      if(tracker.sources(performance.now()+351,'flow').length)throw Error('worker stale sources');
      workerPositive='PASS';
    }finally{tracker.close();}
  }
  // Real browser MediaStream with Chromium's synthetic capture device.
  const video=document.createElement('video');video.muted=true;video.playsInline=true;
  document.body.append(video);
  let stream=null,denied=false;
  const camera=new CameraController({video,createDetector:loadVisionTracker,requestStream:async options=>{
    if(denied)throw new DOMException('synthetic refusal','NotAllowedError');
    stream=await navigator.mediaDevices.getUserMedia(options);
    return stream;
  }});
  try {
    await camera.start();
    if(camera.state!=='active'||!stream||camera.detector.degraded)throw Error('fake-camera startup failed');
    const tracks=stream.getTracks();
    if(tracks.length!==1||tracks[0].kind!=='video'||tracks[0].readyState!=='live')throw Error('unexpected capture tracks');
    const until=performance.now()+5000;
    while(video.readyState<2&&performance.now()<until)await new Promise(r=>setTimeout(r,30));
    if(video.readyState<2)throw Error('fake-camera frame unavailable');
    camera.sample(performance.now(),320,240,'flow');
    if(camera.state!=='active')throw Error('fake-camera inference failed');
    camera.stop();
    if(camera.state!=='idle'||video.srcObject!==null||tracks.some(t=>t.readyState!=='ended'))throw Error('capture not released');
    denied=true;await camera.start();
    if(camera.state!=='error'||camera.detector!==null||camera.stream!==null)throw Error('refusal fallback failed');
    denied=false;await camera.start();
    if(camera.state!=='active')throw Error('restart failed');
    const restarted=stream.getTracks();
    camera.stop();
    if(restarted.some(t=>t.readyState!=='ended'))throw Error('restart capture not released');
  } finally {camera.stop();video.remove();}
  // Exercise actual application DOM and lifecycle, with synthetic capture.
  const iframe=document.createElement('iframe');
  iframe.width='800';iframe.height='600';iframe.allow='camera';
  const loaded=new Promise(resolve=>iframe.addEventListener('load',resolve,{once:true}));
  iframe.src='./';document.body.append(iframe);await loaded;
  const w=iframe.contentWindow,d=iframe.contentDocument;
  const assert=(ok,message)=>{if(!ok)throw Error(message);};
  assert(d&&d.location.origin===location.origin,'UI frame blocked or inaccessible');
  const button=d.getElementById('camera'),pause=d.getElementById('pause'),videoUI=d.getElementById('webcam');
  assert(button&&pause&&videoUI,'UI frame missing application controls');
  const wait=async(pred,message)=>{
    const deadline=performance.now()+30000;
    while(!pred()&&performance.now()<deadline)await new Promise(r=>setTimeout(r,40));
    assert(pred(),message);
  };
  const tracks=()=>videoUI.srcObject?.getTracks()??[];
  const start=async()=>{
    button.click();await wait(()=>button.getAttribute('aria-pressed')==='true','UI camera start');
    const active=tracks();assert(active.length===1&&active[0].readyState==='live','UI live track');return active;
  };
  const stopped=async(active)=>{
    await wait(()=>button.getAttribute('aria-pressed')==='false'&&videoUI.srcObject===null,'UI camera stopped');
    assert(active.every(t=>t.readyState==='ended'),'UI leaked track');
  };
  // Record only origin/scheme and source basename; never query strings or payloads.
  const blockedRequests=new Map();
  function safeTarget(value){
    if(['inline','eval','wasm-eval','self',''].includes(value))return value||'unknown';
    try{const u=new URL(value);return ['http:','https:','ws:','wss:'].includes(u.protocol)?u.origin:u.protocol;}
    catch{return 'unknown';}
  }
  d.addEventListener('securitypolicyviolation',e=>{
    let source=safeTarget(e.sourceFile);
    try{const u=new URL(e.sourceFile);if(u.origin===location.origin)source=u.pathname.split('/').pop()||'document';}catch{}
    const key=JSON.stringify({directive:e.effectiveDirective,target:safeTarget(e.blockedURI),source,disposition:e.disposition});
    blockedRequests.set(key,(blockedRequests.get(key)??0)+1);
  });
  w.performance.setResourceTimingBufferSize(1000);
  assert(videoUI.hidden,'UI preview initially private');
  await wait(()=>button.getAttribute('aria-pressed')==='true','automatic camera start');
  let active=tracks();assert(active.length===1&&active[0].readyState==='live','automatic live track');
  const perf=d.getElementById('perfInfo');
  await wait(()=>perf.dataset.inference==='worker'&&Number(perf.dataset.sampled)===3,'worker did not exercise all three models');
  const overlay=d.getElementById('trackingOverlay'),toggle=d.getElementById('diagnostics'),info=d.getElementById('trackingInfo');
  assert(overlay.hidden&&info.hidden,'diagnostics hidden with active camera by default');
  assert(!toggle.disabled&&toggle.getAttribute('aria-pressed')==='false','diagnostics disabled by default');
  assert(d.getElementById('effect').value==='attraction','default attraction');
  toggle.click();await wait(()=>!overlay.hidden&&!info.hidden,'diagnostics opt-in');
  assert(info.textContent.includes('Dłonie:')&&info.textContent.includes('twarz:')&&info.textContent.includes('ciało:'),'per-modality status');
  assert(!toggle.disabled&&toggle.getAttribute('aria-pressed')==='true','diagnostics enabled');
  toggle.click();assert(overlay.hidden&&info.hidden,'diagnostics disable clears display');
  toggle.click();await wait(()=>!overlay.hidden,'diagnostics reenabled');
  // Verify the live page guard, including a Request object, before timing.
  for(const input of ['https://odml.pa.googleapis.com/v1/log',new w.Request('https://odml.pa.googleapis.com/v1/log',{method:'POST',body:'synthetic'})]){
    let rejected=false;
    try{await w.fetch(input);}catch(e){rejected=e instanceof w.TypeError&&e.message.includes('usage logging blocked by GenVis');}
    assert(rejected,'telemetry fetch guard missing');
  }
  const local=await w.fetch('./vendor/hand_landmarker.task');
  assert(local.ok,'same-origin model fetch broken');
  const frames=[];
  await new Promise(resolve=>{
    let last=null;
    const begin=performance.now();
    const sample=now=>{
      if(last!==null)frames.push(now-last);
      last=now;
      if(frames.length>=120||performance.now()-begin>=3500)resolve();
      else w.requestAnimationFrame(sample);
    };
    w.requestAnimationFrame(sample);
  });
  assert(frames.length>=2,'insufficient frame timing samples');
  assert(button.getAttribute('aria-pressed')==='true'&&active.every(t=>t.readyState==='live'),'UI camera stopped during timing');
  const sorted=[...frames].sort((a,b)=>a-b);
  const mean=frames.reduce((a,b)=>a+b,0)/frames.length;
  assert(Number.isFinite(Number(perf.dataset.renderMs))&&Number.isFinite(Number(perf.dataset.particleMs)),'render timing diagnostics');
  const metrics={render_cpu_ms:Number(perf.dataset.renderMs),particle_cpu_ms:Number(perf.dataset.particleMs),frames:frames.length,mean_frame_ms:mean,p95_frame_ms:sorted[Math.ceil(sorted.length*.95)-1],observed_raf_fps:1000/mean,worker_inference:'PASS',automatic_camera:'PASS',worker_csp:'PASS',worker_positive:workerPositive};
  pause.click();await stopped(active);
  assert(overlay.hidden&&info.hidden&&toggle.disabled,'diagnostics cleared on pause');
  active=await start();
  // Synthetic visibility event tests the application's handler, not OS tab switching.
  Object.defineProperty(d,'hidden',{configurable:true,value:true});
  try{d.dispatchEvent(new w.Event('visibilitychange'));await stopped(active);}
  finally{delete d.hidden;d.dispatchEvent(new w.Event('visibilitychange'));}
  active=await start();
  w.dispatchEvent(new w.Event('pagehide'));await stopped(active);
  active=await start();
  active[0].stop();active[0].dispatchEvent(new w.Event('ended'));await stopped(active);
  const media=w.navigator.mediaDevices,original=media.getUserMedia;
  media.getUserMedia=async()=>{throw new w.DOMException('synthetic refusal','NotAllowedError');};
  try{
    button.click();
    await wait(()=>d.getElementById('status').textContent.includes('Brak zgody'),'UI refusal fallback');
    assert(videoUI.srcObject===null&&button.getAttribute('aria-pressed')==='false','UI refusal cleanup');
  }finally{media.getUserMedia=original;}
  active=await start();
  // Optional sustained synthetic check covers the upstream 60-second logging tick.
  if(document.body.dataset.longPrivacy==='1'){
    await new Promise(r=>setTimeout(r,65000));
    assert(button.getAttribute('aria-pressed')==='true'&&active.every(t=>t.readyState==='live'),'camera stopped during sustained privacy test');
  }
  button.click();await stopped(active);
  await new Promise(r=>setTimeout(r,200));
  const telemetryCsp=[...blockedRequests.entries()].filter(([key])=>JSON.parse(key).target==='https://odml.pa.googleapis.com').reduce((n,[,count])=>n+count,0);
  assert(telemetryCsp===0,'telemetry reached native CSP boundary');
  const resources=w.performance.getEntriesByType('resource').map(e=>new URL(e.name));
  const external=resources.filter(u=>u.origin!==location.origin);
  assert(external.length===0,'unexpected external resource: '+external.map(u=>u.origin).join(', '));
  document.body.dataset.metrics=JSON.stringify({...metrics,resource_count:resources.length,csp_violations:[...blockedRequests.values()].reduce((a,b)=>a+b,0),csp_details:[...blockedRequests.entries()].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([key,count])=>({...JSON.parse(key),count})),telemetry_csp_violations:telemetryCsp,telemetry_fetch_guard:'PASS',sustained_privacy:document.body.dataset.longPrivacy==='1'?'PASS':'NOT_RUN',positive_controls:document.body.dataset.positive==='1'?'PASS':'NOT_RUN'});
  iframe.remove();
  document.body.dataset.result='pass';
}catch(e){document.body.dataset.result='fail';document.body.textContent=String(e)}
await fetch('/__genvis_result',{method:'POST',body:JSON.stringify({result:document.body.dataset.result,detail:document.body.textContent.slice(0,2000),metrics:document.body.dataset.metrics??null})});
""")
            # Real wall-clock completion rather than virtual time / dump-dom,
            # which may end while a second WASM module is still initializing.
            completed=threading.Event()
            reports=[]

            class Handler(http.server.SimpleHTTPRequestHandler):
                def __init__(self,*args,**kwargs):
                    super().__init__(*args,directory=tmp,**kwargs)

                def do_GET(self):
                    if urlsplit(self.path).path.endswith("/__redirect"):
                        self.send_response(302)
                        self.send_header("Location","https://genvis-test.invalid/redirected")
                        self.end_headers()
                        return
                    super().do_GET()

                def do_POST(self):
                    if urlsplit(self.path).path!="/__genvis_result":
                        self.send_error(404)
                        return
                    size=int(self.headers.get("Content-Length","0"))
                    if not 0<size<=8192:
                        self.send_error(400)
                        return
                    reports.append(self.rfile.read(size).decode("utf-8"))
                    self.send_response(204)
                    self.end_headers()
                    completed.set()

            with http.server.ThreadingHTTPServer(("127.0.0.1",0),Handler) as server:
                thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
                try:
                    with (root/"chromium.log").open("w+b") as log:
                        browser=subprocess.Popen([chrome,"--headless","--no-sandbox","--disable-dev-shm-usage",
                            "--disable-background-networking","--no-first-run","--no-proxy-server",
                            "--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream",
                            "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
                            f"--user-data-dir={root/'profile'}",
                            f"http://127.0.0.1:{server.server_port}/app-genvis/smoke.html"],
                            stdout=log,stderr=log)
                        try:
                            received=completed.wait(180 if os.environ.get("GENVIS_LONG_PRIVACY")=="1" else 120)
                        finally:
                            browser.terminate()
                            try:
                                browser.wait(timeout=5)
                            except subprocess.TimeoutExpired:
                                browser.kill()
                                browser.wait(timeout=5)
                        log.seek(0)
                        diagnostics=log.read().decode("utf-8",errors="replace")[-12000:]
                    self.assertTrue(received,"Browser did not report completion: "+diagnostics)
                    self.assertEqual(len(reports),1,reports)
                    import json
                    report=json.loads(reports[0])
                    self.assertEqual(report["result"],"pass",str(report)+diagnostics)
                    metrics=json.loads(report["metrics"])
                    self.assertGreater(metrics["observed_raf_fps"],0)
                    self.assertEqual(metrics["worker_inference"],"PASS")
                    self.assertEqual(metrics["worker_csp"],"PASS")
                    self.assertEqual(metrics["worker_positive"],"PASS" if fixtures else "NOT_RUN")
                    self.assertEqual(metrics["automatic_camera"],"PASS")
                    self.assertEqual(metrics["telemetry_fetch_guard"],"PASS")
                    self.assertEqual(metrics["telemetry_csp_violations"],0)
                    self.assertEqual(metrics["sustained_privacy"],"PASS" if os.environ.get("GENVIS_LONG_PRIVACY")=="1" else "NOT_RUN")
                    self.assertLessEqual(sum(item["count"] for item in metrics["csp_details"]),metrics["csp_violations"])
                    print("GENVIS_SYNTHETIC_METRICS "+json.dumps(metrics,sort_keys=True),flush=True)
                finally:
                    server.shutdown();thread.join(timeout=5)

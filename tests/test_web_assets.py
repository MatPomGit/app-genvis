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
            # Exercise the actual application's CSP, not a duplicate policy.
            html=(app/"index.html").read_text(encoding="utf-8")
            policy=re.search(r'<meta http-equiv="Content-Security-Policy" content="[^"]+">',html)
            self.assertIsNotNone(policy)
            (app/"smoke.html").write_text(
                '<!doctype html><meta charset="utf-8">'+policy.group(0)+
                '<body data-result="pending"><script type="module" src="./smoke.mjs"></script>',
                encoding="utf-8")
            (app/"smoke.mjs").write_text("""import {loadVisionTracker} from './vision.mjs';
try {
  if(!window.isSecureContext)throw Error("secure context required");
  const response=await fetch("./");
  if(!response.ok||!(await response.text()).includes("GenVis Studio"))throw Error("project root index missing");
  const wasm=await fetch("./vendor/wasm/vision_wasm_internal.wasm");
  if(!wasm.ok||!wasm.headers.get("content-type").includes("application/wasm"))throw Error("WASM MIME");
  const detector=await loadVisionTracker();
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
  } finally {detector.close();}
  document.body.dataset.result='pass';
}catch(e){document.body.dataset.result='fail';document.body.textContent=String(e)}
await fetch('/__genvis_result',{method:'POST',body:JSON.stringify({result:document.body.dataset.result,detail:document.body.textContent.slice(0,2000)})});
""")
            # Real wall-clock completion rather than virtual time / dump-dom,
            # which may end while a second WASM module is still initializing.
            completed=threading.Event()
            reports=[]

            class Handler(http.server.SimpleHTTPRequestHandler):
                def __init__(self,*args,**kwargs):
                    super().__init__(*args,directory=tmp,**kwargs)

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
                            "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
                            f"--user-data-dir={root/'profile'}",
                            f"http://127.0.0.1:{server.server_port}/app-genvis/smoke.html"],
                            stdout=log,stderr=log)
                        try:
                            received=completed.wait(60)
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
                finally:
                    server.shutdown();thread.join(timeout=5)

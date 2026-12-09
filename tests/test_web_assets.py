"""Opt-in real MediaPipe initialization/inference; no physical webcam needed."""
from __future__ import annotations
import functools
import http.server
import os
import re
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading
import unittest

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
""")
            handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=tmp)
            with http.server.ThreadingHTTPServer(("127.0.0.1",0),handler) as server:
                thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
                try:
                    result=subprocess.run([chrome,"--headless","--no-sandbox","--disable-dev-shm-usage",
                        "--disable-background-networking","--no-first-run","--no-proxy-server",
                        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
                        f"--user-data-dir={root/'profile'}","--virtual-time-budget=30000","--dump-dom",
                        f"http://127.0.0.1:{server.server_port}/app-genvis/smoke.html"],
                        capture_output=True,text=True,timeout=90)
                    self.assertEqual(result.returncode,0,result.stderr)
                    self.assertIn('data-result="pass"',result.stdout,result.stdout+result.stderr)
                finally:
                    server.shutdown();thread.join(timeout=5)

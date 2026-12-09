"""Opt-in real MediaPipe initialization/inference; no physical webcam needed."""
from __future__ import annotations
import functools
import http.server
import os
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
            app=root/"app"
            shutil.copytree(ROOT/"build/genvis",app)
            (app/"smoke.html").write_text("""<!doctype html><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; img-src 'self'; worker-src 'none'">
<body data-result="pending"><script type="module" src="./smoke.mjs"></script>
""")
            (app/"smoke.mjs").write_text("""import {loadHandLandmarker} from './hands.mjs';
try {
  const detector=await loadHandLandmarker();
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=240;
  canvas.getContext('2d').fillRect(0,0,320,240);
  const result=detector.detectForVideo(canvas,performance.now());
  if(!Array.isArray(result.landmarks))throw Error('invalid landmarks');
  detector.close();
  document.body.dataset.result='pass';
}catch(e){document.body.dataset.result='fail';document.body.textContent=String(e)}
""")
            handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=tmp)
            with http.server.ThreadingHTTPServer(("127.0.0.1",0),handler) as server:
                thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
                try:
                    result=subprocess.run([chrome,"--headless","--no-sandbox","--disable-dev-shm-usage",
                        "--disable-background-networking","--no-first-run",
                        f"--user-data-dir={root/'profile'}","--virtual-time-budget=30000","--dump-dom",
                        f"http://127.0.0.1:{server.server_port}/app/smoke.html"],
                        capture_output=True,text=True,timeout=90)
                    self.assertEqual(result.returncode,0,result.stderr)
                    self.assertIn('data-result="pass"',result.stdout,result.stdout+result.stderr)
                finally:
                    server.shutdown();thread.join(timeout=5)

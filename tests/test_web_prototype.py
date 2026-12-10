"""Run dependency-free JS core tests and a synthetic Chromium UI smoke."""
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

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "src/web"


class WebPrototypeTests(unittest.TestCase):
    def require_tool(self, name, candidates):
        for candidate in candidates:
            path = shutil.which(candidate)
            if path:
                return path
        if os.environ.get("CI") == "true":
            self.fail(f"{name} missing in CI")
        self.skipTest(f"{name} unavailable locally")

    def test_particle_core(self):
        node = self.require_tool("Node", ["node"])
        result = subprocess.run(
            [node, "--test", *map(str, sorted((ROOT / "tests/web").glob("*.test.mjs")))],
            text=True, capture_output=True, timeout=30,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_browser_smoke(self):
        chrome = self.require_tool("Chromium", ["chromium", "google-chrome", "chromium-browser"])
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = ROOT / "build/genvis-pages" if os.environ.get("GENVIS_REAL_ASSETS") == "1" else WEB
            shutil.copytree(source, root / "app-genvis")
            # Same-origin test harness, outside the application artifact.
            (root / "smoke.html").write_text("""<!doctype html><meta charset="utf-8">
<body data-result="pending"><iframe id="app" src="./app-genvis/?camera=off"
width="800" height="600"></iframe><script>
const frame=document.getElementById('app');
frame.addEventListener('load',()=>{
 try {
  const d=frame.contentDocument,w=frame.contentWindow;
  const check=(v,m)=>{if(!v)throw Error(m)};
  const canvas=d.querySelector('canvas'), pause=d.getElementById('pause');
  check(canvas.width>1&&canvas.height>1,'canvas not initialised');
  if(pause.getAttribute('aria-pressed')!=='true')pause.click();
  check(pause.getAttribute('aria-pressed')==='true','pause');
  check(d.getElementById('camera').getAttribute('aria-pressed')==='false','camera initially off');
  check(d.getElementById('webcam').hidden,'preview initially hidden');
  check(d.getElementById('trackingOverlay').hidden&&d.getElementById('trackingInfo').hidden,'no fake detection before camera');
  check(d.getElementById('diagnostics').disabled&&d.getElementById('diagnostics').getAttribute('aria-pressed')==='true','diagnostics defaults');
  const select=d.getElementById('effect');
  const advanced=d.getElementById('advanced');
  check(select.options.length===8&&select.value==='auto','automatic effect by default');
  check(['gravity','light-painting','particle-hands'].every(id=>[...select.options].some(o=>o.value===id)),'new effects');
  const controls=[...advanced.querySelectorAll('select,input')];
  check(controls.length===7,'advanced control inventory');
  const collapsed=()=>!advanced.open&&controls.every(control=>control.getClientRects().length===0);
  check(collapsed(),'advanced controls hidden');
  select.focus();
  check(d.activeElement!==select,'closed selector cannot receive focus');
  check(d.getElementById('camera').getClientRects().length>0,'camera accessible');
  advanced.querySelector('summary').click();
  check(advanced.open&&controls.every(control=>control.getClientRects().length>0),'advanced settings accessible');
  select.focus();
  check(d.activeElement===select,'open selector accepts focus');
  for(const option of select.options){select.value=option.value;select.dispatchEvent(new w.Event('change'))}
  select.value='auto';select.dispatchEvent(new w.Event('change'));
  const count=d.getElementById('count');count.value='200';count.dispatchEvent(new w.Event('input'));
  check(d.getElementById('countValue').value==='200','count');
  d.getElementById('reset').click();
  const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
  check(pixels.some((v,i)=>i%4!==3&&v>80),'no visible particles');
  advanced.querySelector('summary').click();
  check(collapsed(),'advanced controls hidden again');
  pause.click();check(pause.getAttribute('aria-pressed')==='false','resume');
  document.body.dataset.result='pass';
 }catch(e){document.body.dataset.result='fail';document.body.append(String(e))}
});
</script>""", encoding="utf-8")
            handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=tmp)
            with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
                thread = threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    result = subprocess.run([
                        chrome, "--headless", "--no-sandbox", "--disable-dev-shm-usage",
                        "--disable-background-networking", "--no-first-run",
                        f"--user-data-dir={root / 'chrome-profile'}", "--window-size=1000,800",
                        "--virtual-time-budget=3000", "--dump-dom",
                        f"http://127.0.0.1:{server.server_port}/smoke.html",
                    ], text=True, capture_output=True, timeout=40)
                    self.assertEqual(result.returncode, 0, result.stderr)
                    self.assertIn('data-result="pass"', result.stdout, result.stdout + result.stderr)
                finally:
                    server.shutdown()
                    thread.join(timeout=5)


if __name__ == "__main__":
    unittest.main()

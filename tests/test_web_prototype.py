"""Run dependency-free JS core tests and a synthetic Chromium UI smoke."""
from __future__ import annotations

import json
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

    def test_visible_version_matches_component(self):
        html = (WEB / "index.html").read_text(encoding="utf-8")
        version = json.loads((ROOT / "config/component.json").read_text())["version"]
        self.assertIn(f'id="appVersion">{version}</small>', html)
        self.assertIn(f'src="./main.mjs?v={version}"', html)

    def test_particle_core(self):
        node = self.require_tool("Node", ["node"])
        result = subprocess.run(
            [node, "--test", *map(str, sorted((ROOT / "tests/web").glob("*.test.mjs")))],
            text=True, capture_output=True, timeout=30,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        for line in result.stdout.splitlines():
            if "GENVIS_CORE_BENCHMARK " in line:
                print("GENVIS_CORE_BENCHMARK " + line.split("GENVIS_CORE_BENCHMARK ", 1)[1], flush=True)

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
frame.addEventListener('load',async()=>{
 try {
  const d=frame.contentDocument,w=frame.contentWindow;
  const check=(v,m)=>{if(!v)throw Error(m)};
  const canvas=d.querySelector('canvas'), pause=d.getElementById('pause');
  check(canvas.width>1&&canvas.height>1,'canvas not initialised');
  check(/^[0-9]+[.][0-9]+[.][0-9]+$/.test(d.getElementById('appVersion').textContent),'visible version');
  if(pause.getAttribute('aria-pressed')!=='true')pause.click();
  check(pause.getAttribute('aria-pressed')==='true','pause');
  check(d.getElementById('camera').getAttribute('aria-pressed')==='false','camera initially off');
  check(d.getElementById('webcam').hidden,'preview initially hidden');
  check(d.getElementById('trackingOverlay').hidden&&d.getElementById('trackingInfo').hidden,'no fake detection before camera');
  check(d.getElementById('diagnostics').disabled&&d.getElementById('diagnostics').getAttribute('aria-pressed')==='false','diagnostics defaults');
  const select=d.getElementById('effect');
  const advanced=d.getElementById('advanced');
  check(select.options.length===9&&select.value==='attraction','attraction effect by default');
  check(['gravity','light-painting','particle-hands','particle-network'].every(id=>[...select.options].some(o=>o.value===id)),'new effects');
  const controls=[...advanced.querySelectorAll('select,input')];
  check(controls.length===8,'advanced control inventory');
  const collapsed=()=>!advanced.open&&controls.every(control=>control.getClientRects().length===0);
  check(collapsed(),'advanced controls hidden');
  select.focus();
  check(d.activeElement!==select,'closed selector cannot receive focus');
  check(d.getElementById('camera').getClientRects().length>0,'camera accessible');
  advanced.querySelector('summary').click();
  check(advanced.open&&controls.every(control=>control.getClientRects().length>0),'advanced settings accessible');
  select.focus();
  check(d.activeElement===select,'open selector accepts focus');
  const preset=d.getElementById('preset'),palette=d.getElementById('palette');
  check(preset.options.length===6&&palette.options.length===6,'preset/palette inventory');
  preset.value='network';preset.dispatchEvent(new w.Event('change'));
  check(select.value==='particle-network'&&palette.value==='monochrome'&&d.getElementById('count').value==='1100','preset applies');
  preset.value='balanced';preset.dispatchEvent(new w.Event('change'));
  check(select.value==='attraction'&&palette.value==='aurora','balanced preset');
  for(const option of select.options){select.value=option.value;select.dispatchEvent(new w.Event('change'))}
  select.value='auto';select.dispatchEvent(new w.Event('change'));
  const count=d.getElementById('count');count.value='200';count.dispatchEvent(new w.Event('input'));
  check(d.getElementById('countValue').value==='200'&&preset.value==='custom','count/custom preset');
  d.getElementById('reset').click();
  const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
  check(pixels.some((v,i)=>i%4!==3&&v>80),'idle graphics must remain visible');
  // Exercise actual animation, not only select changes while paused.
  const errors=[];
  w.addEventListener('error',e=>errors.push(String(e.message)));
  w.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
  const nextFrame=()=>new Promise(resolve=>w.requestAnimationFrame(resolve));
  for(const id of ['gravity','light-painting','particle-hands','particle-network']){
    select.value=id;select.dispatchEvent(new w.Event('change'));
    d.getElementById('reset').click();
    const before=canvas.toDataURL();
    const box=canvas.getBoundingClientRect();
    canvas.dispatchEvent(new w.PointerEvent('pointermove',{clientX:box.left+box.width*.3,clientY:box.top+box.height*.5}));
    pause.click();check(pause.getAttribute('aria-pressed')==='false','resume '+id);
    for(let i=0;i<8;i++)await nextFrame();
    check(canvas.dataset.effect===id&&canvas.dataset.input==='cursor','effect not rendered '+id);
    check(canvas.toDataURL()!==before,'static canvas '+id);
    if(id==='particle-network')check(Number(canvas.dataset.links)>0,'network edges not rendered');
    check(errors.length===0,'runtime error '+errors.join('; '));
    canvas.dispatchEvent(new w.PointerEvent('pointerleave'));
    for(let i=0;i<4;i++)await nextFrame();
    check(canvas.dataset.input==='idle','input loss '+id);
    const idle=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    check(idle.some((v,i)=>i%4!==3&&v>80),'graphics disappeared '+id);
    pause.click();check(pause.getAttribute('aria-pressed')==='true','pause '+id);
  }
  // Verify spatial response, rather than only animation/pixel differences.
  select.value='attraction';select.dispatchEvent(new w.Event('change'));
  d.getElementById('reset').click();
  const box=canvas.getBoundingClientRect();
  const move=x=>canvas.dispatchEvent(new w.PointerEvent('pointermove',{clientX:box.left+box.width*x,clientY:box.top+box.height*.5}));
  const centroid=()=>{
    const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    let sum=0,n=0;
    for(let i=0;i<pixels.length;i+=4)if(Math.max(pixels[i],pixels[i+1],pixels[i+2])>80){sum+=(i/4)%canvas.width;n++;}
    check(n>0,'no visible tracking response');
    return sum/n/canvas.width;
  };
  move(.25);pause.click();
  for(let i=0;i<12;i++)await nextFrame();
  const left=centroid();
  move(.75);
  for(let i=0;i<30;i++)await nextFrame();
  const right=centroid();
  check(left<.4&&right>.6&&right-left>.25,'graphics fail to follow input '+left+' '+right);
  canvas.dispatchEvent(new w.PointerEvent('pointerleave'));
  pause.click();
  select.value='auto';select.dispatchEvent(new w.Event('change'));
  advanced.querySelector('summary').click();
  check(collapsed(),'advanced controls hidden again');
  pause.click();check(pause.getAttribute('aria-pressed')==='false','resume');
  document.body.dataset.result='pass';
 }catch(e){document.body.dataset.result='fail';document.body.append(String(e))}
 await fetch('/__smoke_result',{method:'POST',body:JSON.stringify({result:document.body.dataset.result,detail:document.body.textContent.slice(0,2000)})});
});
</script>""", encoding="utf-8")
            page_requested = threading.Event()
            completed = threading.Event()
            reports = []

            class Handler(http.server.SimpleHTTPRequestHandler):
                def __init__(self, *args, **kwargs):
                    super().__init__(*args, directory=tmp, **kwargs)

                def do_GET(self):
                    if self.path == "/smoke.html":
                        page_requested.set()
                    super().do_GET()

                def do_POST(self):
                    if self.path != "/__smoke_result":
                        self.send_error(404)
                        return
                    size = int(self.headers.get("Content-Length", "0"))
                    if not 0 < size <= 8192:
                        self.send_error(400)
                        return
                    reports.append(self.rfile.read(size).decode("utf-8"))
                    self.send_response(204)
                    self.end_headers()
                    completed.set()

            with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
                thread = threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    # Real rAF frames; virtual time can finish before compositor frames.
                    with (root / "chromium.log").open("w+b") as log:
                        browser = subprocess.Popen([
                            chrome, "--headless", "--no-sandbox", "--disable-dev-shm-usage",
                            "--disable-background-networking", "--no-first-run", "--no-proxy-server",
                            "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
                            f"--user-data-dir={root / 'chrome-profile'}", "--window-size=1000,800",
                            f"http://127.0.0.1:{server.server_port}/smoke.html",
                        ], stdout=log, stderr=log)
                        try:
                            # Allow a slow Chromium launch without consuming the UI test budget.
                            started = page_requested.wait(60)
                            received = started and completed.wait(45)
                        finally:
                            browser.terminate()
                            try:
                                browser.wait(timeout=5)
                            except subprocess.TimeoutExpired:
                                browser.kill()
                                browser.wait(timeout=5)
                        log.seek(0)
                        diagnostics = log.read().decode("utf-8", errors="replace")[-12000:]
                    self.assertTrue(started, "Chromium did not request smoke page within 60 s: " + diagnostics)
                    self.assertTrue(received, "Browser UI did not report completion within 45 s: " + diagnostics)
                    self.assertEqual(len(reports), 1)
                    report = json.loads(reports[0])
                    self.assertEqual(report["result"], "pass", str(report) + diagnostics)
                finally:
                    server.shutdown()
                    thread.join(timeout=5)


if __name__ == "__main__":
    unittest.main()

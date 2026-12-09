"""Test the actual loopback web launcher without downloads or physical camera."""
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from urllib.request import urlopen
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from run_genvis import make_server


class GenvisLauncherTests(unittest.TestCase):
    def test_default_entry_is_genvis(self):
        self.assertIn('ENTRY = "scripts/run_genvis.py"', (ROOT / "run.py").read_text())

    def test_serves_real_application_and_security_headers(self):
        with make_server(ROOT / "src/web") as server:
            self.assertEqual(server.server_address[0], "127.0.0.1")
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            base = f"http://127.0.0.1:{server.server_port}"
            try:
                with urlopen(base + "/", timeout=3) as response:
                    self.assertIn(b"GenVis Studio", response.read())
                    self.assertEqual(response.headers["Permissions-Policy"], "camera=(self), microphone=()")
                with urlopen(base + "/main.mjs", timeout=3) as response:
                    self.assertEqual(response.headers.get_content_type(), "text/javascript")
                with urlopen(base + "/vision-worker.js", timeout=3) as response:
                    self.assertIn("connect-src 'self'", response.headers["Content-Security-Policy"])
                    self.assertIn("worker-src 'none'", response.headers["Content-Security-Policy"])
                with self.assertRaises(HTTPError) as exc:
                    urlopen(base + "/../README.md", timeout=3)
                self.assertEqual(exc.exception.code, 404)
            finally:
                server.shutdown()
                thread.join(timeout=3)

    def test_no_directory_listing_and_wasm_mime(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "model.wasm").write_bytes(b"synthetic")
            with make_server(root) as server:
                thread = threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                base = f"http://127.0.0.1:{server.server_port}"
                try:
                    with self.assertRaises(HTTPError) as exc:
                        urlopen(base + "/", timeout=3)
                    self.assertEqual(exc.exception.code, 404)
                    with urlopen(base + "/model.wasm", timeout=3) as response:
                        self.assertEqual(response.headers.get_content_type(), "application/wasm")
                finally:
                    server.shutdown()
                    thread.join(timeout=3)

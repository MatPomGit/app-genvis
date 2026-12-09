"""Run the real GenVis web application locally; never publish assets."""
from __future__ import annotations

import argparse
import functools
import hashlib
import http.server
from pathlib import Path
import sys
import webbrowser

from prepare_genvis import prepare as prepare_assets
from prepare_genvis_pages import (
    POLICY, candidate_files, inventory, prepare, validate_candidate,
)

ROOT = Path(__file__).resolve().parents[1]


def local_candidate(root=ROOT):
    source = root / "src/web"
    # Cache by content, not modification time. Never delete existing builds.
    inputs = inventory(source)
    for name in ("config/mediapipe-assets.json", "config/genvis-pages-policy.json",
                 "scripts/prepare_genvis.py", "scripts/prepare_genvis_pages.py",
                 *POLICY["root_legal_files"]):
        inputs[name] = hashlib.sha256((root / name).read_bytes()).hexdigest()
    key = hashlib.sha256(repr(sorted(inputs.items())).encode()).hexdigest()
    cache = root / "build/local" / key
    prepared, candidate = cache / "prepared", cache / "site"
    if not prepared.exists():
        print("Preparing pinned local MediaPipe models (first launch)...", flush=True)
        prepare_assets(prepared)
    expected = candidate_files(source, prepared, root)
    if not candidate.exists():
        prepare(source, prepared, root, candidate)
    validate_candidate(candidate, expected)
    return candidate


class LocalHandler(http.server.SimpleHTTPRequestHandler):
    def list_directory(self, path):
        self.send_error(404)
        return None

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Permissions-Policy", "camera=(self), microphone=()")
        if self.path.split("?", 1)[0].endswith("/vision-worker.js"):
            self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'none'")
        super().end_headers()

    def guess_type(self, path):
        if str(path).endswith(".wasm"):
            return "application/wasm"
        if str(path).endswith(".mjs"):
            return "text/javascript"
        return super().guess_type(path)


def make_server(directory, port=0):
    handler = functools.partial(LocalHandler, directory=str(directory))
    return http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cursor-only", action="store_true", help="start without model downloads")
    parser.add_argument("--no-browser", action="store_true", help="print the URL only")
    parser.add_argument("--port", type=int, default=0, help="local port (default: automatic)")
    args = parser.parse_args(argv)
    try:
        directory = ROOT / "src/web" if args.cursor_only else local_candidate()
        with make_server(directory, args.port) as server:
            url = f"http://127.0.0.1:{server.server_port}/" + ("?camera=off" if args.cursor_only else "")
            print(f"GenVis Studio: {url}\nStop: Ctrl+C", flush=True)
            if args.cursor_only:
                print("Cursor-only mode; models are not installed.", flush=True)
            if not args.no_browser:
                try:
                    webbrowser.open(url)
                except (OSError, webbrowser.Error):
                    print("Open the URL manually.", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
        return 0
    except (OSError, ValueError, RuntimeError) as exc:
        print(f"GenVis startup failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

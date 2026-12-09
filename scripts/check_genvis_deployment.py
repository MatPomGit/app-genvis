"""Fail-closed preflight for an explicitly authorized Pages deployment."""
from __future__ import annotations

import json
import os
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]


def check(ref, event_sha, checkout_sha, requested_sha, approved_sha, assets, pages):
    if ref != "refs/heads/main":
        raise ValueError("Only main may be deployed")
    if not re.fullmatch(r"[0-9a-f]{40}", event_sha or ""):
        raise ValueError("Invalid commit SHA")
    if len({event_sha, checkout_sha, requested_sha, approved_sha}) != 1:
        raise ValueError("Exact SHA approval required")
    if assets.get("distribution_approved") is not True or pages.get("distribution_approved") is not True:
        raise ValueError("Distribution review remains blocked")


def main():
    checkout = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    assets = json.loads((ROOT / "config/mediapipe-assets.json").read_text())
    pages = json.loads((ROOT / "config/genvis-pages-policy.json").read_text())
    check(os.environ.get("GITHUB_REF"), os.environ.get("GITHUB_SHA"), checkout,
          os.environ.get("REQUESTED_SHA"), os.environ.get("APPROVED_SHA"), assets, pages)
    print("PASS: deployment preflight; operator and protected environment remain required")


if __name__ == "__main__":
    main()

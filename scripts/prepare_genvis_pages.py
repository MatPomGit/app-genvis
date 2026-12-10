"""Assemble and verify a local Pages candidate; never upload or deploy."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
POLICY = json.loads((ROOT / "config/genvis-pages-policy.json").read_text(encoding="utf-8"))


def sha256(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def inventory(root):
    if not root.is_dir() or root.is_symlink():
        raise ValueError(f"Invalid artifact directory: {root}")
    result = {}
    for path in root.rglob("*"):
        if path.is_symlink():
            raise ValueError(f"Symlink forbidden: {path}")
        if path.is_file():
            result[path.relative_to(root).as_posix()] = sha256(path)
        elif not path.is_dir():
            raise ValueError(f"Unexpected filesystem entry: {path}")
    return result


def require_relative(name):
    path = PurePosixPath(name)
    if path.is_absolute() or ".." in path.parts or path.as_posix() != name:
        raise ValueError(f"Unsafe allowlist path: {name}")
    return name


def candidate_files(source, prepared, legal_root, policy=POLICY):
    sources = set(map(require_relative, policy["source_files"]))
    legal = set(map(require_relative, policy["root_legal_files"]))
    vendor = {require_relative(k): v for k,v in policy["vendor_sha256"].items()}
    if len(sources | legal | set(vendor)) != len(sources) + len(legal) + len(vendor):
        raise ValueError("Overlapping allowlist entries")
    source_hashes = inventory(source)
    if set(source_hashes) != sources:
        raise ValueError("Unexpected application source inventory")
    prepared_hashes = inventory(prepared)
    if set(prepared_hashes) != sources | set(vendor) | {"asset-report.json"}:
        raise ValueError("Unexpected prepared asset inventory")
    if any(prepared_hashes[k] != source_hashes[k] for k in sources):
        raise ValueError("Prepared app differs from source")
    if any(prepared_hashes[k] != v for k,v in vendor.items()):
        raise ValueError("Vendor hash mismatch")
    expected = {name: (prepared/name, prepared_hashes[name]) for name in sources | set(vendor)}
    for name in legal:
        path = legal_root/name
        if not path.is_file() or path.is_symlink():
            raise ValueError(f"Missing regular legal file: {name}")
        expected[name] = (path, sha256(path))
    return expected


def validate_candidate(candidate, expected):
    actual = inventory(candidate)
    if actual != {name: digest for name, (_,digest) in expected.items()}:
        raise ValueError("Pages candidate differs from the exact allowlist or hashes")
    return actual


def prepare(source, prepared, legal_root, destination, policy=POLICY):
    if destination.exists() or destination.is_symlink():
        raise FileExistsError(f"Candidate already exists: {destination}")
    expected = candidate_files(source, prepared, legal_root, policy)
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="genvis-pages-",dir=destination.parent) as tmp:
        staged = Path(tmp)/"candidate"
        staged.mkdir()
        for name,(origin,_) in sorted(expected.items()):
            target=staged/name
            target.parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(origin,target)
        actual=validate_candidate(staged,expected)
        staged.rename(destination)
    return actual


def main():
    hashes = prepare(ROOT/"src/web", ROOT/"build/genvis", ROOT, ROOT/"build/genvis-pages")
    assets = json.loads((ROOT/"config/mediapipe-assets.json").read_text(encoding="utf-8"))
    version = json.loads((ROOT/"config/component.json").read_text(encoding="utf-8"))["version"]
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    report = {"schema_version":1,"version":version,"commit":revision,
              "distribution_approved":assets["distribution_approved"] is True,"files":hashes}
    # Intentionally outside the static candidate.
    (ROOT/"build/genvis-pages-manifest.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(report,indent=2))
    print("PASS: local Pages candidate inventory; NOT publication approval")


if __name__=="__main__":
    main()

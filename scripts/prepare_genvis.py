"""Prepare local GenVis test assets; never deploy or modify tracked sources."""
from __future__ import annotations
import base64
import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import tarfile
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
PIN = json.loads((ROOT / "config/mediapipe-assets.json").read_text())
BUILD = ROOT / "build"
DEST = BUILD / "genvis"


def digest(path: Path, algorithm="sha256"):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, algorithm).digest()


def verify_package_integrity(actual: str, reported: str, pinned: str):
    """The registry's self-reported digest alone is insufficient."""
    if not pinned or actual != reported or actual != pinned:
        raise ValueError("npm package integrity mismatch")


def extract_file(archive, member, destination):
    info = archive.getmember(member)
    if not info.isfile() or not 0 < info.size <= 64 * 1024 * 1024:
        raise ValueError(f"Unexpected package member: {member}")
    with archive.extractfile(info) as source, destination.open("wb") as target:
        shutil.copyfileobj(source, target)


def prepare(destination=DEST):
    destination = Path(destination)
    if destination.exists() or destination.is_symlink():
        raise FileExistsError(f"{destination} exists; move the old build before rebuilding")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="genvis-", dir=destination.parent) as tmp:
        work = Path(tmp)
        app = work / "app"
        shutil.copytree(ROOT / "src/web", app)
        vendor = app / "vendor"
        vendor.mkdir()
        (vendor / "wasm").mkdir()
        result = subprocess.run(
            ["npm", "pack", f"{PIN['package']}@{PIN['version']}",
             "--registry=https://registry.npmjs.org", "--ignore-scripts",
             "--json", "--pack-destination", str(work)],
            cwd=work, check=True, capture_output=True, text=True, timeout=120,
        )
        metadata = json.loads(result.stdout)[0]
        if metadata["name"] != PIN["package"] or metadata["version"] != PIN["version"]:
            raise ValueError("Unexpected package identity")
        package = work / Path(metadata["filename"]).name
        actual = "sha512-" + base64.b64encode(digest(package, "sha512")).decode()
        verify_package_integrity(actual, metadata.get("integrity"), PIN["package_sha512"])
        with tarfile.open(package, "r:gz") as archive:
            manifest = json.load(archive.extractfile("package/package.json"))
            if manifest.get("name") != PIN["package"] or manifest.get("version") != PIN["version"]:
                raise ValueError("Package manifest mismatch")
            if manifest.get("license") != "Apache-2.0":
                raise ValueError("Unexpected MediaPipe package license")
            if manifest.get("dependencies"):
                raise ValueError("New runtime dependencies require review")
            names = set(archive.getnames())
            bundle = "package/vision_bundle.mjs"
            if bundle not in names:
                module = manifest.get("module", "")
                bundle = "package/" + module.removeprefix("./")
                if not module or bundle not in names:
                    raise ValueError("Expected standalone ESM bundle not found")
            extract_file(archive,bundle,vendor/"vision_bundle.mjs")
            for name in sorted(names):
                path = PurePosixPath(name)
                if len(path.parts)==3 and path.parts[:2]==("package","wasm") and path.suffix in {".js",".mjs",".wasm"}:
                    extract_file(archive,name,vendor/"wasm"/path.name)
            if not list((vendor/"wasm").glob("*.wasm")):
                raise ValueError("WASM missing")
            for name in sorted(names):
                if len(PurePosixPath(name).parts)==2 and PurePosixPath(name).name.upper().startswith(("LICENSE","NOTICE")):
                    extract_file(archive,name,vendor/PurePosixPath(name).name)
        models=[{"filename":"hand_landmarker.task","url":PIN["model_url"],"sha256":PIN["model_sha256"]},*PIN.get("additional_models",[])]
        for spec in models:
            model=vendor/spec["filename"]
            if model.parent != vendor or not spec["sha256"]:
                raise ValueError("Invalid model pin")
            with urllib.request.urlopen(spec["url"], timeout=45) as response:
                if response.geturl()!=spec["url"]:
                    raise ValueError("Unexpected model redirect")
                data=response.read(32*1024*1024+1)
                if not 0<len(data)<=32*1024*1024:
                    raise ValueError("Invalid model size")
                model.write_bytes(data)
            if digest(model).hex()!=spec["sha256"]:
                raise ValueError(f"Model hash mismatch: {spec['filename']}")
        model_hash=PIN["model_sha256"]
        report={"package":PIN["package"],"version":PIN["version"],"package_integrity":actual,
                "model_url":PIN["model_url"],"model_sha256":model_hash,
                "distribution_approved":PIN["distribution_approved"] is True,"files":{str(p.relative_to(app)):digest(p).hex()
                    for p in sorted(app.rglob("*")) if p.is_file()}}
        (app/"asset-report.json").write_text(json.dumps(report,indent=2)+"\n")
        app.rename(destination)
    print(json.dumps(report,indent=2))


if __name__=="__main__":
    prepare()

#!/usr/bin/env python3
import hashlib
import json
import os
import platform
import shutil
import subprocess
from pathlib import Path


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def file_info(path: Path):
    if not path.exists() or not path.is_file():
        return {"path": str(path), "exists": False}
    return {"path": str(path), "exists": True, "size": path.stat().st_size, "sha256": sha256_file(path)}


def detect_platform():
    sysname = platform.system().lower()
    machine = platform.machine().lower()
    arch = "x64" if machine in ("x86_64", "amd64") else ("arm64" if machine in ("aarch64", "arm64") else machine)
    osname = "windows" if sysname.startswith("win") else ("macos" if sysname == "darwin" else "linux")
    distro = None
    distro_version = None
    if osname == "linux":
        os_release = Path("/etc/os-release")
        if os_release.exists():
            data = {}
            for line in os_release.read_text(errors="ignore").splitlines():
                if "=" in line:
                    k, v = line.split("=", 1)
                    data[k] = v.strip().strip('"')
            distro = (data.get("ID") or "").lower() or None
            distro_version = data.get("VERSION_ID") or None
    return {"os": osname, "arch": arch, "platformKey": f"{osname}-{arch}", "distro": distro, "distroVersion": distro_version}


def which(cmd: str):
    return shutil.which(cmd)


def run(cmd, cwd=None, timeout=120, env=None):
    p = subprocess.run(cmd, cwd=cwd, env=env, text=True, capture_output=True, timeout=timeout)
    return {"cmd": cmd, "code": p.returncode, "ok": p.returncode == 0, "stdout": p.stdout[-4000:], "stderr": p.stderr[-4000:]}


def load_json(path: Path):
    return json.loads(path.read_text())


def verify_manifest_files(base: Path, manifest: dict):
    missing = []
    for f in manifest.get("files", []):
        rel = f.get("path") if isinstance(f, dict) else f
        if not rel:
            continue
        if not (base / rel).exists():
            missing.append(rel)
    return {"ok": len(missing) == 0, "missing": missing, "count": len(manifest.get("files", []))}


def verify_release_package(base: Path):
    # expects release.json and manifest.json in package root
    result = {"ok": True, "checks": []}
    for name in ("release.json", "manifest.json"):
        p = base / name
        info = file_info(p)
        ok = info.get("exists", False)
        result["checks"].append({"name": name, **info, "ok": ok})
        if not ok:
            result["ok"] = False
    rel_path = base / "release.json"
    if rel_path.exists():
        rel = load_json(rel_path)
        for item in rel.get("files", []):
            p = base / item["path"]
            exists = p.exists() and p.is_file()
            size_ok = (p.stat().st_size == item["size"]) if exists else False
            sha = sha256_file(p) if exists else None
            sha_ok = (sha == item["sha256"]) if exists else False
            ok = exists and size_ok and sha_ok
            result["checks"].append({"name": item["path"], "exists": exists, "size_ok": size_ok, "sha_ok": sha_ok, "ok": ok})
            if not ok:
                result["ok"] = False
    return result

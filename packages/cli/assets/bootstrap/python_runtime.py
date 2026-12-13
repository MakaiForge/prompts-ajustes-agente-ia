#!/usr/bin/env python3
import os
import shutil
import subprocess
from pathlib import Path

from verifier import run


def detect_python():
    candidates = []
    for name in ("python3", "python"):
        p = shutil.which(name)
        if p:
            candidates.append(p)
    # Windows launcher
    py = shutil.which("py")
    if py:
        candidates.append(py + " -3")
    seen = set()
    out = []
    for c in candidates:
        if c in seen:
            continue
        seen.add(c)
        cmd = c.split() + ["-c", "import sys; print(sys.version.split()[0])"]
        try:
            r = subprocess.run(cmd, text=True, capture_output=True, timeout=10)
            if r.returncode == 0:
                out.append({"command": c, "version": r.stdout.strip()})
        except Exception:
            pass
    return out


def venv_paths(root: Path):
    if os.name == "nt":
        return {"dir": root, "python": root / "Scripts" / "python.exe", "pip": root / "Scripts" / "pip.exe"}
    return {"dir": root, "python": root / "bin" / "python", "pip": root / "bin" / "pip"}


def ensure_venv(root: Path, python_cmd: str = None):
    root = Path(root)
    vp = venv_paths(root)
    if vp["python"].exists():
        return {"ok": True, "created": False, "venv": str(root), "python": str(vp["python"])}
    root.parent.mkdir(parents=True, exist_ok=True)
    py = python_cmd or (shutil.which("python3") or shutil.which("python") or "python3")
    cmd = py.split() + ["-m", "venv", str(root)]
    r = run(cmd, timeout=300)
    ok = r["ok"] and vp["python"].exists()
    return {"ok": ok, "created": ok, "venv": str(root), "python": str(vp["python"]) if vp["python"].exists() else None, "result": r}


def install_requirements(venv_root: Path, requirements: Path):
    vp = venv_paths(Path(venv_root))
    if not vp["python"].exists():
        return {"ok": False, "error": f"venv python missing: {vp['python']}"}
    if not Path(requirements).exists():
        return {"ok": False, "error": f"requirements missing: {requirements}"}
    # upgrade pip tooling is best-effort; requirements install is the real check
    run([str(vp["python"]), "-m", "pip", "install", "--upgrade", "pip"], timeout=300)
    r = run([str(vp["python"]), "-m", "pip", "install", "-r", str(requirements)], timeout=1200)
    return {"ok": r["ok"], "venv": str(venv_root), "requirements": str(requirements), "result": r}

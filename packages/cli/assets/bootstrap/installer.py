#!/usr/bin/env python3
import json
import os
import shutil
import subprocess
from pathlib import Path

from verifier import detect_platform, run, sha256_file


def ensure_dir(p: Path):
    p.mkdir(parents=True, exist_ok=True)
    return p


def copy_tree(src: Path, dst: Path):
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst)


def atomic_extract_zip(zip_path: Path, target_dir: Path):
    target_dir = Path(target_dir)
    ensure_dir(target_dir.parent)
    staging = target_dir.parent / (target_dir.name + ".staging")
    backup = target_dir.parent / (target_dir.name + ".backup")
    if staging.exists():
        shutil.rmtree(staging)
    ensure_dir(staging)
    # use python zipfile to avoid external unzip dependency on windows
    import zipfile
    with zipfile.ZipFile(zip_path) as z:
        bad = [n for n in z.namelist() if n.startswith("/") or n.startswith("\\") or ".." in Path(n).parts]
        if bad:
            raise RuntimeError(f"unsafe zip entries: {bad[:3]}")
        z.extractall(staging)
    # normalize single root
    entries = [p for p in staging.iterdir()]
    payload = entries[0] if len(entries) == 1 and entries[0].is_dir() else staging
    if target_dir.exists():
        if backup.exists():
            shutil.rmtree(backup)
        target_dir.replace(backup)
    payload.replace(target_dir)
    if staging.exists():
        shutil.rmtree(staging, ignore_errors=True)
    return {"ok": True, "target": str(target_dir), "backup": str(backup) if backup.exists() else None}


def verify_sha256(path: Path, expected: str):
    got = sha256_file(Path(path))
    ok = got.lower() == expected.lower()
    return {"ok": ok, "expected": expected.lower(), "got": got}


def check_commands(commands):
    results = []
    for cmd in commands:
        p = shutil.which(cmd)
        results.append({"command": cmd, "found": bool(p), "path": p})
    return results

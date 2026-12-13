#!/usr/bin/env python3
import json
from pathlib import Path

from verifier import detect_platform, load_json


def load_manifest(path: Path):
    return load_json(Path(path))


def select_package(index: dict, sysinfo: dict):
    pkgs = index.get("packages") or []
    # exact os+arch+distro
    for p in pkgs:
        if p.get("os") == sysinfo.get("os") and p.get("arch") == sysinfo.get("arch") and p.get("distro") == sysinfo.get("distro"):
            return p
    # compatible distros
    for p in pkgs:
        if p.get("os") == sysinfo.get("os") and p.get("arch") == sysinfo.get("arch"):
            compat = [str(x).lower() for x in (p.get("compatibleDistros") or [])]
            if sysinfo.get("distro") in compat:
                return p
    # os+arch only
    for p in pkgs:
        if p.get("os") == sysinfo.get("os") and p.get("arch") == sysinfo.get("arch") and not p.get("distro"):
            return p
    return None


def plan_from_index(index_path: Path, sysinfo=None):
    sysinfo = sysinfo or detect_platform()
    index = load_manifest(index_path)
    selected = select_package(index, sysinfo)
    plan = {
        "ok": selected is not None,
        "system": sysinfo,
        "index": str(index_path),
        "selected": selected,
        "errors": [],
        "warnings": [],
    }
    if not selected:
        plan["errors"].append(f"no compatible package for {sysinfo.get('platformKey')} distro={sysinfo.get('distro')}")
        return plan
    for k in ("url", "sha256"):
        v = str(selected.get(k) or "")
        if not v or "REQUIRED" in v or "PLACEHOLDER" in v:
            plan["warnings"].append(f"selected package field not ready: {k}")
    return plan

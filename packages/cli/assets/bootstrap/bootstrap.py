#!/usr/bin/env python3
"""Makai Bootstrap helper (Category A).

Small, auditable entrypoint for local bootstrap package operations:
- detect system
- verify package files (release.json hashes/sizes)
- plan external-deps by platform
- create/check python venv

No secrets. No network downloads unless explicit URL is passed to a future command.
"""
import argparse
import json
import sys
from pathlib import Path

from dependency_manager import plan_from_index
from installer import verify_sha256
from python_runtime import detect_python, ensure_venv
from verifier import detect_platform, verify_release_package


def cmd_detect(_args):
    return detect_platform()


def cmd_verify_package(args):
    base = Path(args.path).resolve()
    return verify_release_package(base)


def cmd_plan_external(args):
    return plan_from_index(Path(args.index).resolve())


def cmd_detect_python(_args):
    return {"pythons": detect_python()}


def cmd_ensure_venv(args):
    return ensure_venv(Path(args.path).resolve(), args.python)


def cmd_sha256(args):
    return verify_sha256(Path(args.file).resolve(), args.expected)


def main():
    p = argparse.ArgumentParser(prog="makai-bootstrap")
    sub = p.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("detect")
    s.set_defaults(fn=cmd_detect)

    s = sub.add_parser("verify-package")
    s.add_argument("--path", default=".")
    s.set_defaults(fn=cmd_verify_package)

    s = sub.add_parser("plan-external")
    s.add_argument("--index", required=True)
    s.set_defaults(fn=cmd_plan_external)

    s = sub.add_parser("detect-python")
    s.set_defaults(fn=cmd_detect_python)

    s = sub.add_parser("ensure-venv")
    s.add_argument("--path", required=True)
    s.add_argument("--python")
    s.set_defaults(fn=cmd_ensure_venv)

    s = sub.add_parser("sha256")
    s.add_argument("--file", required=True)
    s.add_argument("--expected", required=True)
    s.set_defaults(fn=cmd_sha256)

    args = p.parse_args()
    out = args.fn(args)
    print(json.dumps(out, ensure_ascii=False, indent=2))
    if isinstance(out, dict) and out.get("ok") is False:
        sys.exit(1)


if __name__ == "__main__":
    main()

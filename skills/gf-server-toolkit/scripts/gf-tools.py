#!/usr/bin/env python3
"""Dispatcher do toolkit GrandFantasia (skill gf-server-toolkit).

Uso:
    gf-tools.py list [categoria] [--main] [--risk read] [--json]
    gf-tools.py show <id> [--json] [--run-help]
    gf-tools.py run <id> [args...] [--allow-write] [--dry-run] [--timeout N] [--json]
    gf-tools.py doc --list | --grep TEXTO | <path>
    gf-tools.py env | categories | manifest
    gf-tools.py verify [--full] [--json]

O app instala o toolkit completo em ~/.local/share/makaicode/grandfantasia
(tools/ + docs/ + FULL-MANIFEST.json) no primeiro uso. GF_TOOLS/GF_DOCS
sobrescrevem esse caminho; a fonte externa e a copia do fork sao fallback.
"""

from __future__ import annotations

import argparse
import collections
import hashlib
import json
import os
import re
import shlex
import subprocess
import sys
from pathlib import Path

SKILL = Path(__file__).resolve().parents[1]
MANIFEST_PATH = SKILL / "references" / "tools.json"
SOURCE_COPY = Path(__file__).resolve().parents[3] / "grandfantasia"
CONFIG_PATH = Path(
    os.environ.get("MAKAICODE_CONFIG_DIR", str(Path.home() / ".config" / "makaicode"))
) / "gf-tools.json"
TOOLS_BASE = Path(os.environ.get("MAKAICODE_TOOLS_DIR", str(Path.home())))


def installed_home() -> Path:
    suffix = Path(".local") / "share" / "makaicode" / "grandfantasia"
    candidates: list[Path] = []
    override = os.environ.get("MAKAICODE_TOOLS_DIR")
    if override:
        candidates.append(Path(override) / suffix)
        candidates.append(Path(override) / "makaicode-tools" / suffix)
    try:
        data = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        if data.get("gf_home"):
            candidates.append(Path(data["gf_home"]))
    except Exception:
        pass
    candidates.append(TOOLS_BASE / suffix)
    candidates.append(TOOLS_BASE / "makaicode-tools" / suffix)
    try:
        for base in TOOLS_BASE.glob("*/makaicode-tools"):
            candidates.append(base / suffix)
    except OSError:
        pass
    for candidate in candidates:
        if (candidate / "FULL-MANIFEST.json").is_file():
            return candidate
    return candidates[0]


INSTALLED_HOME = installed_home()
INSTALLED_TOOLS = INSTALLED_HOME / "tools"
INSTALLED_DOCS = INSTALLED_HOME / "docs"
SOURCE_ROOT = Path(os.environ["GF_SOURCE"]) if os.environ.get("GF_SOURCE") else None
DOC_SUFFIXES = {".md", ".py", ".sh", ".txt", ".java", ".c", ".h", ".asm", ".def"}


def load_manifest() -> dict:
    if not MANIFEST_PATH.is_file():
        raise SystemExit(f"manifesto nao encontrado: {MANIFEST_PATH}")
    return json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))


def pick_root(env_name: str, installed: Path, manifest: dict, key: str) -> Path:
    if os.environ.get(env_name):
        return Path(os.environ[env_name])
    if installed.is_dir():
        return installed
    fallback = manifest.get("roots", {}).get(key)
    if fallback and Path(fallback).is_dir():
        return Path(fallback)
    if SOURCE_ROOT is not None:
        external = SOURCE_ROOT / ("tools" if key == "GF_TOOLS" else "docs")
        if external.is_dir():
            return external
    return installed


def roots(manifest: dict) -> tuple[Path, Path]:
    return (
        pick_root("GF_TOOLS", INSTALLED_TOOLS, manifest, "GF_TOOLS"),
        pick_root("GF_DOCS", INSTALLED_DOCS, manifest, "GF_DOCS"),
    )


def find_tool(manifest: dict, query: str) -> dict:
    tools = manifest["tools"]
    for key in ("id", "source", "path"):
        for entry in tools:
            if entry[key] == query:
                return entry
    matches = [entry for entry in tools if entry["id"].endswith("/" + query) or entry["path"].endswith("/" + query)]
    if len(matches) == 1:
        return matches[0]
    if not matches:
        raise SystemExit(f"ferramenta nao encontrada: {query}")
    options = "\n".join(f"  {entry['id']}" for entry in matches[:20])
    raise SystemExit(f"ferramenta ambigua: {query}\n{options}")


def short(text: str, limit: int = 100) -> str:
    text = re.sub(r"\s+", " ", text or "").strip()
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def print_table(entries: list[dict], show_docs: bool = False) -> None:
    if not entries:
        print("(nenhuma ferramenta)")
        return
    print(f"{'ID':<58} {'RISCO':<8} {'RUN':<4} O QUE FAZ")
    print("-" * 120)
    for entry in entries:
        run = "sim" if entry.get("runnable") else "nao"
        print(f"{entry['id']:<58} {entry.get('risk','?'):<8} {run:<4} {short(entry.get('description',''))}")
        if show_docs and entry.get("docs"):
            for doc in entry["docs"][:2]:
                print(f"  doc: {doc}")


def cmd_list(manifest: dict, argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="gf-tools.py list", add_help=True)
    parser.add_argument("category", nargs="?")
    parser.add_argument("--main", action="store_true")
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--risk", choices=["read", "write", "build", "network", "unknown"])
    parser.add_argument("--runnable", action="store_true")
    parser.add_argument("--gui", action="store_true")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    entries = manifest["tools"]
    if args.category:
        wanted = args.category.rstrip("/")
        entries = [
            entry
            for entry in entries
            if entry["category"] == wanted
            or entry["category"].startswith(wanted + "/")
            or entry["category"].endswith("/" + wanted)
            or entry["id"].startswith(wanted + "/")
            or entry["id"] == wanted
        ]
    if args.main:
        entries = [entry for entry in entries if entry.get("main")]
    if args.risk:
        entries = [entry for entry in entries if entry.get("risk") == args.risk]
    if args.runnable:
        entries = [entry for entry in entries if entry.get("runnable")]
    if args.gui:
        entries = [entry for entry in entries if entry.get("gui")]
    entries = sorted(entries, key=lambda entry: entry["id"])
    if args.limit:
        entries = entries[: args.limit]
    if args.json:
        print(json.dumps(entries, ensure_ascii=False, indent=2))
    else:
        print_table(entries)
        print(f"\n{len(entries)} ferramenta(s)")
    return 0


def cmd_show(manifest: dict, argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="gf-tools.py show", add_help=True)
    parser.add_argument("tool")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--run-help", action="store_true")
    args = parser.parse_args(argv)
    entry = find_tool(manifest, args.tool)
    if args.run_help:
        return run_tool(entry, ["--help"], allow_write=False, dry_run=False, timeout=0, as_json=False, quiet=False)
    if args.json:
        print(json.dumps(entry, ensure_ascii=False, indent=2))
        return 0
    print(f"id:          {entry['id']}")
    print(f"categoria:   {entry['category']}")
    print(f"tipo:        {entry['kind']} ({entry.get('interpreter') or 'n/a'})")
    print(f"executavel:  {'sim' if entry.get('runnable') else 'nao'}")
    print(f"gui:         {'sim' if entry.get('gui') else 'nao'}")
    print(f"risco:       {entry.get('risk')}")
    print(f"principal:   {'sim' if entry.get('main') else 'nao'}")
    print(f"origem:      {entry['source']}")
    print(f"copia fork:  {entry['copied']}")
    print(f"descricao:   {entry.get('description')}")
    if entry.get("args"):
        print(f"args:        {', '.join(entry['args'])}")
    if entry.get("docs"):
        print("docs:")
        for doc in entry["docs"]:
            print(f"  - {doc}")
    print("\nuse: python3 gf-tools.py run", entry["id"], "--help")
    return 0


def build_env(manifest: dict) -> tuple[Path, Path, dict]:
    tools, docs = roots(manifest)
    env = os.environ.copy()
    env["GF_TOOLS"] = str(tools)
    env["GF_DOCS"] = str(docs)
    # scripts do toolkit importam modulos da raiz e de subpastas (gf761_tool, gf_patch_engine em
    # patch-binario): inclui todas no PYTHONPATH, a raiz primeiro.
    import_paths = [str(tools)] + sorted(str(p) for p in tools.iterdir() if p.is_dir() and not p.name.startswith(".") and (p / "__init__.py").exists() is False and any(p.glob("*.py")))
    env["PYTHONPATH"] = os.pathsep.join(import_paths) + (os.pathsep + env["PYTHONPATH"] if env.get("PYTHONPATH") else "")
    ghidra = tools / "_ghidra" / "ghidra_12.1.2_PUBLIC"
    if not ghidra.is_dir():
        ghidra = Path(env.get("MAKAICODE_TOOLS_DIR", str(Path.home()))) / ".local" / "opt" / "ghidra_12.1.2_PUBLIC"
    if ghidra.is_dir():
        env.setdefault("GHIDRA_INSTALL_DIR", str(ghidra))
    java = Path(env.get("MAKAICODE_TOOLS_DIR", str(Path.home()))) / ".local" / "opt" / "jdk-21"
    if java.is_dir():
        env.setdefault("JAVA_HOME", str(java))
    wine = tools / ".wine-test"
    if wine.is_dir():
        env.setdefault("WINEPREFIX", str(wine))
    venv = tools / "patch-venv" / "bin"
    path = env.get("PATH", "")
    if venv.is_dir():
        path = str(venv) + os.pathsep + path
    if java.is_dir():
        path = str(java / "bin") + os.pathsep + path
    env["PATH"] = path
    env.setdefault("PYTHONIOENCODING", "utf-8")
    env.setdefault("PYTHONUNBUFFERED", "1")
    return tools, docs, env


def run_tool(
    entry: dict,
    tool_args: list[str],
    *,
    allow_write: bool,
    dry_run: bool,
    timeout: int,
    as_json: bool,
    quiet: bool,
) -> int:
    manifest = load_manifest()
    tools, docs, env = build_env(manifest)
    base = tools if entry["root"] == "tools" else docs
    script = base / entry["path"]
    risk = entry.get("risk", "unknown")

    if os.environ.get("GF_MCP_READ_ONLY") == "1" and risk != "read":
        print(f"erro: MCP em modo de leitura bloqueia risco '{risk}'", file=sys.stderr)
        return 2

    if not entry.get("runnable"):
        print(f"erro: {entry['id']} nao e executavel direto (tipo {entry['kind']})", file=sys.stderr)
        return 2
    if risk in {"write", "build", "network"} and not allow_write:
        print(
            f"erro: risco '{risk}' exige --allow-write (confirme o alvo e o backup)",
            file=sys.stderr,
        )
        return 2
    if entry.get("gui") and not quiet:
        print("aviso: ferramenta GUI; precisa de display ou variante CLI", file=sys.stderr)
    if not script.is_file():
        print(f"erro: arquivo nao encontrado: {script}", file=sys.stderr)
        print("abra o app para extrair o bundle ou defina GF_TOOLS/GF_DOCS", file=sys.stderr)
        return 2

    if entry["kind"] == "python":
        python = tools / "patch-venv" / "bin" / "python"
        command = [str(python) if python.is_file() else sys.executable, str(script), *tool_args]
    elif entry["kind"] == "bash":
        command = ["bash", str(script), *tool_args]
    else:
        print(f"erro: tipo {entry['kind']} nao suportado pelo dispatcher", file=sys.stderr)
        return 2

    if dry_run:
        payload = {
            "tool": entry["id"],
            "risk": risk,
            "cwd": str(base),
            "command": command,
            "env": {"GF_TOOLS": str(tools), "GF_DOCS": str(docs)},
        }
        if as_json:
            print(json.dumps(payload, ensure_ascii=False, indent=2))
        else:
            print(f"cwd: {base}")
            print(f"cmd: {shlex.join(command)}")
        return 0

    try:
        result = subprocess.run(
            command,
            cwd=str(base),
            env=env,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout or None,
        )
    except subprocess.TimeoutExpired as exc:
        print(f"erro: timeout de {timeout}s ao executar {entry['id']}", file=sys.stderr)
        if exc.stdout:
            print(exc.stdout, end="" if exc.stdout.endswith("\n") else "\n")
        if exc.stderr:
            print(exc.stderr, end="" if exc.stderr.endswith("\n") else "\n", file=sys.stderr)
        return 124
    except KeyboardInterrupt:
        print("interrompido", file=sys.stderr)
        return 130

    if as_json:
        print(
            json.dumps(
                {
                    "tool": entry["id"],
                    "risk": risk,
                    "cwd": str(base),
                    "command": command,
                    "returncode": result.returncode,
                    "stdout": result.stdout,
                    "stderr": result.stderr,
                },
                ensure_ascii=False,
                indent=2,
            )
        )
    else:
        if not quiet:
            if result.stdout:
                print(result.stdout, end="" if result.stdout.endswith("\n") else "\n")
            if result.stderr:
                print(result.stderr, end="" if result.stderr.endswith("\n") else "\n", file=sys.stderr)
            print(f"\n[exit {result.returncode}] {entry['id']}", file=sys.stderr)
    return result.returncode


def cmd_run(manifest: dict, argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="gf-tools.py run", add_help=False)
    parser.add_argument("--allow-write", action="store_true")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--timeout", type=int, default=0)
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--quiet", action="store_true")
    parser.add_argument("tool", nargs="?")
    args, rest = parser.parse_known_args(argv)
    if not args.tool:
        print("uso: gf-tools.py run <id> [args...] [--allow-write] [--dry-run] [--json]", file=sys.stderr)
        return 2
    entry = find_tool(manifest, args.tool)
    if rest and rest[0] == "--":
        rest = rest[1:]
    return run_tool(
        entry,
        rest,
        allow_write=args.allow_write,
        dry_run=args.dry_run,
        timeout=args.timeout,
        as_json=args.json,
        quiet=args.quiet,
    )


def doc_base() -> Path:
    manifest = load_manifest()
    _, docs = roots(manifest)
    if docs.is_dir():
        return docs
    if INSTALLED_DOCS.is_dir():
        return INSTALLED_DOCS
    if (SOURCE_COPY / "docs").is_dir():
        return SOURCE_COPY / "docs"
    if SOURCE_ROOT is not None and (SOURCE_ROOT / "docs").is_dir():
        return SOURCE_ROOT / "docs"
    return docs


def iter_docs(base: Path) -> list[Path]:
    if not base.is_dir():
        return []
    return sorted(
        path
        for path in base.rglob("*")
        if path.is_file() and path.suffix.lower() in DOC_SUFFIXES and path.resolve().is_relative_to(base.resolve())
    )


def cmd_doc(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="gf-tools.py doc", add_help=True)
    parser.add_argument("path", nargs="?")
    parser.add_argument("--list", action="store_true")
    parser.add_argument("--grep")
    parser.add_argument("--ignore-case", action="store_true")
    parser.add_argument("--max", type=int, default=0)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    base = doc_base()
    if args.list:
        docs = iter_docs(base)
        rel = [path.relative_to(base).as_posix() for path in docs]
        if args.json:
            print(json.dumps({"base": str(base), "docs": rel}, ensure_ascii=False, indent=2))
        else:
            print(f"base: {base}")
            for item in rel:
                print(item)
            print(f"\n{len(rel)} documento(s)")
        return 0
    if args.grep:
        flags = re.I if args.ignore_case else 0
        pattern = re.compile(args.grep, flags)
        hits: list[dict] = []
        limit = args.max or 40
        for path in iter_docs(base):
            try:
                lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
            except OSError:
                continue
            for number, line in enumerate(lines, 1):
                if pattern.search(line):
                    hits.append(
                        {
                            "path": path.relative_to(base).as_posix(),
                            "line": number,
                            "text": line.strip()[:300],
                        }
                    )
                    if len(hits) >= limit:
                        break
            if len(hits) >= limit:
                break
        if args.json:
            print(json.dumps({"base": str(base), "hits": hits}, ensure_ascii=False, indent=2))
        else:
            for hit in hits:
                print(f"{hit['path']}:{hit['line']}: {hit['text']}")
            print(f"\n{len(hits)} ocorrencia(s) em {base}")
        return 0
    if not args.path:
        print("uso: gf-tools.py doc --list | --grep TEXTO | <path>", file=sys.stderr)
        return 2
    rel = args.path[5:] if args.path.startswith("docs/") else args.path
    if not (base / rel).resolve().is_relative_to(base.resolve()):
        print("erro: documento fora de GF_DOCS", file=sys.stderr)
        return 2
    path = base / rel
    if not path.is_file():
        path = SOURCE_COPY / "docs" / rel
    if not path.is_file() and SOURCE_ROOT is not None:
        path = SOURCE_ROOT / "docs" / rel
    if not path.is_file():
        print(f"erro: documento nao encontrado: {args.path}", file=sys.stderr)
        print("abra o app para extrair o bundle ou defina GF_DOCS", file=sys.stderr)
        return 2
    text = path.read_text(encoding="utf-8", errors="replace")
    lines = text.splitlines()
    if args.max:
        lines = lines[: args.max]
    if args.json:
        print(json.dumps({"path": str(path), "text": "\n".join(lines)}, ensure_ascii=False, indent=2))
    else:
        print("\n".join(lines))
    return 0


def cmd_env(manifest: dict, argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="gf-tools.py env")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    tools, docs, _ = build_env(manifest)
    payload = {
        "GF_TOOLS": str(tools),
        "GF_TOOLS_existe": tools.is_dir(),
        "GF_DOCS": str(docs),
        "GF_DOCS_existe": docs.is_dir(),
        "python_venv": str(tools / "patch-venv" / "bin" / "python"),
        "python_venv_existe": (tools / "patch-venv" / "bin" / "python").is_file(),
        "ghidra": str(tools / "_ghidra" / "ghidra_12.1.2_PUBLIC"),
        "ghidra_existe": (tools / "_ghidra" / "ghidra_12.1.2_PUBLIC").is_dir(),
        "wine": str(tools / ".wine-test"),
        "wine_existe": (tools / ".wine-test").is_dir(),
        "manifest": str(MANIFEST_PATH),
        "config": str(CONFIG_PATH),
        "config_existe": CONFIG_PATH.is_file(),
        "instalado": str(INSTALLED_HOME),
        "instalado_existe": INSTALLED_HOME.is_dir(),
        "full_manifest": str(INSTALLED_HOME / "FULL-MANIFEST.json"),
        "full_manifest_existe": (INSTALLED_HOME / "FULL-MANIFEST.json").is_file(),
        "source_root": str(SOURCE_ROOT) if SOURCE_ROOT is not None else None,
        "source_root_existe": SOURCE_ROOT is not None and SOURCE_ROOT.is_dir(),
        "source_copy": str(SOURCE_COPY),
        "source_copy_existe": SOURCE_COPY.is_dir(),
        "ferramentas": manifest["counts"]["tools"],
    }
    if args.json:
        print(json.dumps(payload, ensure_ascii=False, indent=2))
    else:
        for key, value in payload.items():
            print(f"{key:<20} {value}")
    return 0


def cmd_categories(manifest: dict, argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="gf-tools.py categories")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    counts = collections.Counter(entry["category"] for entry in manifest["tools"])
    payload = [{"category": key, "tools": value} for key, value in sorted(counts.items())]
    if args.json:
        print(json.dumps(payload, ensure_ascii=False, indent=2))
    else:
        for item in payload:
            print(f"{item['tools']:>4}  {item['category']}")
        print(f"\n{len(payload)} categoria(s), {manifest['counts']['tools']} ferramenta(s)")
    return 0


def cmd_manifest(manifest: dict, argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="gf-tools.py manifest")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    if args.json:
        print(json.dumps(manifest, ensure_ascii=False, indent=2))
    else:
        print(f"manifesto: {MANIFEST_PATH}")
        print(f"fonte:     {manifest['source']}")
        print(f"gerado:    {manifest['generated']}")
        for key, value in manifest["counts"].items():
            print(f"{key:<10} {value}")
    return 0


def cmd_verify(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="gf-tools.py verify")
    parser.add_argument("--full", action="store_true")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--max", type=int, default=20)
    args = parser.parse_args(argv)
    manifest_path = INSTALLED_HOME / "FULL-MANIFEST.json"
    if not manifest_path.is_file():
        print(f"erro: manifesto completo nao encontrado: {manifest_path}", file=sys.stderr)
        print("abra o app para extrair o bundle ou defina MAKAICODE_TOOLS_DIR", file=sys.stderr)
        return 2
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    base = manifest_path.parent
    errors: list[str] = []
    checked = 0
    bytes_checked = 0
    for entry in data.get("entries", []):
        path = base / entry["path"]
        if entry.get("type") == "symlink":
            if not path.is_symlink():
                errors.append(f"symlink ausente: {entry['path']}")
            elif os.readlink(path) != entry.get("target"):
                errors.append(f"symlink alterado: {entry['path']}")
            checked += 1
            continue
        if not path.is_file():
            errors.append(f"arquivo ausente: {entry['path']}")
            continue
        size = path.stat().st_size
        if size != entry.get("size"):
            errors.append(f"tamanho diferente: {entry['path']}")
            continue
        if args.full:
            digest = hashlib.sha256()
            with path.open("rb") as handle:
                for chunk in iter(lambda: handle.read(1 << 20), b""):
                    digest.update(chunk)
            if digest.hexdigest() != entry.get("sha256"):
                errors.append(f"sha256 diferente: {entry['path']}")
        checked += 1
        bytes_checked += size
        if len(errors) >= args.max:
            break
    payload = {
        "manifest": str(manifest_path),
        "root": str(base),
        "full": args.full,
        "checked": checked,
        "bytes": bytes_checked,
        "errors": errors,
        "ok": not errors,
    }
    if args.json:
        print(json.dumps(payload, ensure_ascii=False, indent=2))
    else:
        print(f"manifesto: {manifest_path}")
        print(f"raiz:      {base}")
        print(f"modo:      {'sha256' if args.full else 'tamanho'}")
        print(f"checados:  {checked}")
        print(f"bytes:     {bytes_checked}")
        if errors:
            for error in errors[: args.max]:
                print(f"ERRO: {error}")
            print(f"\n{len(errors)} erro(s)")
        else:
            print("\nok: toolkit integro")
    return 1 if errors else 0


def help_text() -> str:
    return """gf-tools.py — dispatcher do toolkit GrandFantasia

Comandos:
  list [categoria] [--main] [--risk read] [--runnable] [--json]
  show <id> [--json] [--run-help]
  run <id> [args...] [--allow-write] [--dry-run] [--timeout N] [--json]
  doc --list | --grep TEXTO | <path>
  env [--json]
  categories [--json]
  manifest [--json]
  verify [--full] [--json]

Exemplos:
  gf-tools.py list --main
  gf-tools.py list lojas-npcs
  gf-tools.py show tools/lojas-npcs/add_fantasia.py
  gf-tools.py run tools/ini-colunas/verify_gamedata.py --gamedir /caminho/db
  gf-tools.py run tools/lojas-npcs/add_fantasia.py --help
  gf-tools.py doc docs/05-traducao/178-como-continuar-traducao-pt.md

Variaveis: GF_TOOLS, GF_DOCS.
Risco write/build/network exige --allow-write.
"""


def main(argv: list[str] | None = None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if not argv or argv[0] in {"-h", "--help", "help"}:
        print(help_text())
        return 0
    command = argv[0]
    rest = argv[1:]
    if command in {"env"}:
        return cmd_env(load_manifest(), rest)
    if command in {"doc"}:
        return cmd_doc(rest)
    if command == "verify":
        return cmd_verify(rest)
    manifest = load_manifest()
    if command == "list":
        return cmd_list(manifest, rest)
    if command == "show":
        return cmd_show(manifest, rest)
    if command == "run":
        return cmd_run(manifest, rest)
    if command == "categories":
        return cmd_categories(manifest, rest)
    if command == "manifest":
        return cmd_manifest(manifest, rest)
    print(f"comando desconhecido: {command}\n", file=sys.stderr)
    print(help_text(), file=sys.stderr)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())

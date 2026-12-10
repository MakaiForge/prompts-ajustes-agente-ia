#!/usr/bin/env python3
"""Smoke-test do MCP gf-tools pelo stdio (sem o framework de teste).

Sobe gf_mcp.py, faz initialize + tools/list e chama as tools de leitura com
argumentos conhecidos, mostrando isError e o inicio de cada resposta.

    GF_TOOLS_MCP=<gf_mcp.py> [GF_DEST=lila] [GF_ITEM=30004] \
        python3 gf_mcp_smoke.py

Config do jogo vem do gf-tools.json / GF_* como o proprio MCP.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
MCP = os.environ.get("GF_TOOLS_MCP", str(HERE / "gf_mcp.py"))
PY = os.environ.get("GF_TOOLS_PYTHON", sys.executable)
READ_CALLS = [
    ("gf_char", {"dest": os.environ.get("GF_DEST", "lila")}),
    ("gf_inventory", {"dest": os.environ.get("GF_DEST", "lila"), "limit": 5}),
    ("gf_item", {"id": os.environ.get("GF_ITEM", "30004")}),
    ("gf_store", {"shop": 1}),
    ("gf_scene", {"scene": "S003"}),
    ("gf_collection", {"item": "7808"}),
]


def run() -> int:
    proc = subprocess.Popen(
        [PY, MCP],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        text=True,
    )

    def send(obj: dict) -> None:
        assert proc.stdin is not None
        proc.stdin.write(json.dumps(obj) + "\n")
        proc.stdin.flush()

    def recv() -> dict:
        assert proc.stdout is not None
        return json.loads(proc.stdout.readline())

    send({"jsonrpc": "2.0", "id": 1, "method": "initialize",
          "params": {"protocolVersion": "2024-11-05", "capabilities": {},
                     "clientInfo": {"name": "gf-smoke", "version": "1"}}})
    info = (recv().get("result") or {}).get("serverInfo") or {}
    print(f"INIT: {info.get('name')} {info.get('version')}")
    send({"jsonrpc": "2.0", "method": "notifications/initialized"})
    send({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
    tools = {t["name"]: t for t in recv()["result"]["tools"]}
    print(f"TOOLS: {len(tools)} -> {', '.join(sorted(tools))}")

    falhas = 0
    rid = 10
    for name, args in READ_CALLS:
        tool = tools.get(name)
        if not tool:
            print(f"{name}: AUSENTE")
            falhas += 1
            continue
        missing = [r for r in (tool.get("inputSchema") or {}).get("required") or [] if r not in args]
        if missing:
            print(f"{name}: ARGUMENTO FALTANDO {missing}")
            falhas += 1
            continue
        send({"jsonrpc": "2.0", "id": rid, "method": "tools/call",
              "params": {"name": name, "arguments": args}})
        rid += 1
        result = (recv().get("result")) or {}
        text = (result.get("content") or [{}])[0].get("text", "")
        is_error = bool(result.get("isError"))
        falhas += is_error
        print(f"{name}: isError={is_error} -> {text[:120].replace(chr(10), ' ')}")

    if proc.stdin is not None:
        proc.stdin.close()
    proc.terminate()
    print("RESULTADO:", "OK" if falhas == 0 else f"{falhas} falha(s)")
    return 0 if falhas == 0 else 1


if __name__ == "__main__":
    raise SystemExit(run())

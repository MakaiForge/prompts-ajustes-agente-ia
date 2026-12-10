#!/usr/bin/env python3
"""MCP stdio do produto para o toolkit GrandFantasia.

Expõe 5 tools sobre o mesmo manifesto da skill:
  gf_list  — lista/filtra ferramentas
  gf_show  — detalha uma ferramenta
  gf_run   — executa uma ferramenta classificada como leitura
  gf_doc   — lista, busca ou lê documentos
  gf_verify — confere o toolkit instalado contra o FULL-MANIFEST.json

Não depende do pacote `mcp`; fala JSON-RPC por linha (stdio), como o cliente
MCP do MakaiCode. O bootstrap registra o servidor. Escrita exige o dispatcher
CLI com autorização explícita, nunca apenas uma flag enviada pelo modelo.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

SERVER_NAME = "gf-tools"
SERVER_VERSION = "1.0.0"
PROTOCOL_VERSION = "2024-11-05"
DISPATCHER = Path(__file__).with_name("gf-tools.py")

TOOLS = [
    {
        "name": "gf_list",
        "description": "Lista ou filtra as ferramentas GrandFantasia do manifesto (884 entradas).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "category": {"type": "string", "description": "Categoria, ex.: tools/lojas-npcs ou lojas-npcs"},
                "main": {"type": "boolean", "description": "Somente as 53 ferramentas principais"},
                "risk": {
                    "type": "string",
                    "enum": ["read", "write", "build", "network", "unknown"],
                    "description": "Filtra por risco",
                },
                "runnable": {"type": "boolean", "description": "Somente executáveis diretos"},
                "limit": {"type": "integer", "minimum": 1, "description": "Máximo de resultados"},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_show",
        "description": "Mostra caminho, tipo, risco, argumentos e docs de uma ferramenta.",
        "inputSchema": {
            "type": "object",
            "properties": {"tool": {"type": "string", "description": "ID, source ou sufixo único"}},
            "required": ["tool"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_run",
        "description": "Executa ferramenta de leitura pelo dispatcher. Escrita, build, rede e risco desconhecido são bloqueados no MCP; use o dispatcher CLI com autorização explícita.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "tool": {"type": "string", "description": "ID da ferramenta"},
                "args": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Argumentos repassados à ferramenta",
                },
                "allow_write": {
                    "type": "boolean",
                    "description": "Compatibilidade: true é recusado. Uma flag do modelo não autoriza escrita.",
                },
                "timeout_seconds": {
                    "type": "integer",
                    "minimum": 1,
                    "maximum": 3600,
                    "description": "Timeout do processo (padrão 300)",
                },
            },
            "required": ["tool"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_doc",
        "description": "Lista, busca (grep) ou lê documentos em GF_DOCS.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "Caminho relativo a docs/, ex.: 05-traducao/178-..."},
                "grep": {"type": "string", "description": "Texto/regex para buscar nos docs"},
                "list": {"type": "boolean", "description": "Lista os documentos disponíveis"},
                "max": {"type": "integer", "minimum": 1, "description": "Máximo de linhas/ocorrências"},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_verify",
        "description": "Verifica o toolkit instalado contra o FULL-MANIFEST.json; full confere SHA-256 de todos os arquivos.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "full": {"type": "boolean", "description": "Confere SHA-256 (lento, ~8,6 GB)"},
                "max_errors": {"type": "integer", "minimum": 1, "description": "Máximo de erros retornados"},
            },
            "additionalProperties": False,
        },
    },
]


def log(message: str) -> None:
    print(f"[{SERVER_NAME}] {message}", file=sys.stderr, flush=True)


def dispatcher(args: list[str], timeout: int = 60) -> tuple[int, str, str]:
    try:
        result = subprocess.run(
            [sys.executable, str(DISPATCHER), *args],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
            env={**os.environ, "GF_MCP_READ_ONLY": "1"},
        )
        return result.returncode, result.stdout, result.stderr
    except subprocess.TimeoutExpired as exc:
        stdout = exc.stdout or ""
        stderr = (exc.stderr or "") + f"\ntimeout de {timeout}s"
        return 124, stdout, stderr
    except OSError as exc:
        return 2, "", f"erro ao executar dispatcher: {exc}"


def text_result(text: str, is_error: bool = False) -> dict:
    return {"content": [{"type": "text", "text": text}], "isError": is_error}


def call_gf_list(arguments: dict) -> dict:
    args = ["list", "--json"]
    if arguments.get("category"):
        args.insert(1, str(arguments["category"]))
    if arguments.get("main"):
        args.append("--main")
    if arguments.get("risk"):
        args.extend(["--risk", str(arguments["risk"])])
    if arguments.get("runnable"):
        args.append("--runnable")
    if arguments.get("limit"):
        args.extend(["--limit", str(int(arguments["limit"]))])
    code, out, err = dispatcher(args)
    return text_result(out or err, code != 0)


def call_gf_show(arguments: dict) -> dict:
    tool = str(arguments.get("tool", "")).strip()
    if not tool:
        return text_result("gf_show exige 'tool'", True)
    code, out, err = dispatcher(["show", tool, "--json"])
    return text_result(out or err, code != 0)


def call_gf_run(arguments: dict) -> dict:
    if arguments.get("allow_write"):
        return text_result("MCP em modo de leitura; escrita/build/rede exige dispatcher CLI e autorização explícita", True)
    tool = str(arguments.get("tool", "")).strip()
    if not tool:
        return text_result("gf_run exige 'tool'", True)
    timeout = int(arguments.get("timeout_seconds") or 300)
    args = ["run", "--json", "--timeout", str(timeout)]
    if arguments.get("allow_write"):
        args.append("--allow-write")
    args.append(tool)
    args.append("--")
    for value in arguments.get("args") or []:
        args.append(str(value))
    code, out, err = dispatcher(args, timeout=timeout + 30)
    if code != 0 and err:
        out = (out + "\n" + err).strip()
    return text_result(out or err, code != 0)


def call_gf_doc(arguments: dict) -> dict:
    args = ["doc", "--json"]
    if arguments.get("list"):
        args.append("--list")
    elif arguments.get("grep"):
        args.extend(["--grep", str(arguments["grep"])])
    elif arguments.get("path"):
        args.append(str(arguments["path"]))
    else:
        return text_result("gf_doc exige path, grep ou list", True)
    if arguments.get("max"):
        args.extend(["--max", str(int(arguments["max"]))])
    code, out, err = dispatcher(args)
    return text_result(out or err, code != 0)


def call_gf_verify(arguments: dict) -> dict:
    args = ["verify", "--json"]
    if arguments.get("full"):
        args.append("--full")
    if arguments.get("max_errors"):
        args.extend(["--max", str(int(arguments["max_errors"]))])
    code, out, err = dispatcher(args, timeout=3600 if arguments.get("full") else 120)
    return text_result(out or err, code != 0)


HANDLERS = {
    "gf_list": call_gf_list,
    "gf_show": call_gf_show,
    "gf_run": call_gf_run,
    "gf_doc": call_gf_doc,
    "gf_verify": call_gf_verify,
}

# Tools de dados do jogo (gf_data.py): leitura do servidor/banco e escrita
# com dry_run + confirm. Se o modulo faltar, o MCP continua so com as 5 base.
def _wrap_data_handler(handler):
    """Converte o dict de gf_data no resultado MCP (content de texto JSON)."""

    def wrapped(arguments: dict) -> dict:
        try:
            out = handler(arguments)
        except SystemExit as exc:
            return text_result(f"erro: {exc}", True)
        except Exception as exc:  # noqa: BLE001
            return text_result(f"erro: {exc}", True)
        ok = not isinstance(out, dict) or out.get("ok", True)
        return text_result(json.dumps(out, ensure_ascii=False, indent=2), not ok)

    return wrapped


try:
    import gf_data as _gf_data

    TOOLS = TOOLS + _gf_data.TOOLS
    HANDLERS = {**HANDLERS, **{name: _wrap_data_handler(fn) for name, fn in _gf_data.HANDLERS.items()}}
except Exception as _exc:  # noqa: BLE001
    log(f"gf_data indisponivel: {_exc}")


def send(payload: dict) -> None:
    sys.stdout.write(json.dumps(payload, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def error(request_id, code: int, message: str) -> None:
    send({"jsonrpc": "2.0", "id": request_id, "error": {"code": code, "message": message}})


def handle(request: dict) -> None:
    method = request.get("method")
    request_id = request.get("id")
    params = request.get("params") or {}

    if method == "initialize":
        send(
            {
                "jsonrpc": "2.0",
                "id": request_id,
                "result": {
                    "protocolVersion": PROTOCOL_VERSION,
                    "capabilities": {"tools": {"listChanged": False}},
                    "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
                },
            }
        )
        return
    if method == "notifications/initialized":
        return
    if method == "ping":
        send({"jsonrpc": "2.0", "id": request_id, "result": {}})
        return
    if method == "tools/list":
        send({"jsonrpc": "2.0", "id": request_id, "result": {"tools": TOOLS}})
        return
    if method == "tools/call":
        name = params.get("name")
        arguments = params.get("arguments") or {}
        handler = HANDLERS.get(name)
        if not handler:
            error(request_id, -32602, f"tool desconhecida: {name}")
            return
        try:
            result = handler(arguments)
        except Exception as exc:  # noqa: BLE001
            result = text_result(f"erro: {exc}", True)
        send({"jsonrpc": "2.0", "id": request_id, "result": result})
        return
    if method == "shutdown":
        send({"jsonrpc": "2.0", "id": request_id, "result": None})
        return
    if method == "exit":
        raise SystemExit(0)
    error(request_id, -32601, f"method desconhecido: {method}")


def main() -> int:
    log(f"iniciado; dispatcher={DISPATCHER}")
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            request = json.loads(line)
        except json.JSONDecodeError as exc:
            error(None, -32700, f"JSON invalido: {exc}")
            continue
        if not isinstance(request, dict):
            error(None, -32600, "request deve ser objeto")
            continue
        try:
            handle(request)
        except SystemExit:
            return 0
        except Exception as exc:  # noqa: BLE001
            log(f"erro: {exc}")
            error(request.get("id"), -32603, str(exc))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""gf-updater falso para testar gf_client_apply sem tocar no cliente real.

Sobe um HTTP local que imita /api/version e /api/cliente-file, grava o que
recebeu e sai. Uso em teste:

    updater = MockUpdater()            # porta livre automatica
    with updater:
        os.environ["GF_UPDATER"] = updater.base
        gd.tool_client_apply({...})
    print(updater.recebidos)           # [{path, bytes}, ...]
"""

from __future__ import annotations

import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse


class MockUpdater:
    def __init__(self, client_version: str = "0.0.3150") -> None:
        self.client_version = client_version
        self.recebidos: list[dict] = []
        self._server: HTTPServer | None = None
        self._thread: threading.Thread | None = None

    @property
    def base(self) -> str:
        host, port = self._server.server_address[:2]
        return f"http://{host}:{port}"

    def start(self) -> "MockUpdater":
        recebidos = self.recebidos
        client_version = self.client_version

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args) -> None:
                pass

            def _json(self, code: int, obj: dict) -> None:
                body = json.dumps(obj).encode()
                self.send_response(code)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def do_GET(self) -> None:  # noqa: N802
                if urlparse(self.path).path == "/api/version":
                    return self._json(200, {"version": "9.9.9", "clientVersion": client_version})
                self._json(404, {"erro": "nao encontrado"})

            def do_POST(self) -> None:  # noqa: N802
                url = urlparse(self.path)
                size = int(self.headers.get("Content-Length") or 0)
                body = self.rfile.read(size)
                if url.path == "/api/cliente-file":
                    rel = parse_qs(url.query).get("path", [""])[0]
                    recebidos.append({"path": unquote(rel), "bytes": len(body)})
                    return self._json(
                        200,
                        {"ok": True, "size": len(body), "path": rel, "clientVersion": client_version},
                    )
                self._json(404, {"erro": "rota"})

        self._server = HTTPServer(("127.0.0.1", 0), Handler)
        self._thread = threading.Thread(target=self._server.serve_forever, daemon=True)
        self._thread.start()
        return self

    def stop(self) -> None:
        if self._server is not None:
            self._server.shutdown()
            self._server.server_close()

    def __enter__(self) -> "MockUpdater":
        return self.start()

    def __exit__(self, *exc) -> None:
        self.stop()


if __name__ == "__main__":
    with MockUpdater() as updater:
        print(updater.base)
        input("Enter para sair...")

#!/usr/bin/env python3
"""Tools de dados GrandFantasia para o MCP gf-tools.

Le e (opcionalmente) grava dados do servidor 761:
  - .ini do servidor em Data/db e Data/scene (texto Big5; .bin RC4 easyfun)
  - PostgreSQL do servidor via docker exec psql

Todos os caminhos vem de config/env (gf-tools.json, GF_SERVER_*, GF_PANEL_HOME,
GF_CONTAINER, GF_PG_*, GF_CLIENT_ROOT, GF_UPDATER). Nenhum caminho fixo de
maquina.

O cliente (C_Npc/T_Npc/T_Dialogue e demais .ini) fica em GF_CLIENT_ROOT e e
publicado pelo gf-updater em GF_UPDATER (POST /api/cliente-file, que grava o
arquivo, sobe client-version.txt e reconstroi catalog.db).

Escrita: sempre com backup .bak-<timestamp>, e so com dry_run=false e
confirm=<token> retornado pelo dry_run. Tabelas do jogo (player_mail/mailitem/
collection) so recebem INSERT.

Cliente: .ini em data/db e data/Translate do cliente (C_Npc/T_Npc/T_Dialogue)
vieram do gf-updater; a publicacao (POST /api/cliente-file, que grava, sobe a
versao do cliente e reconstroi o catalog.db) e sempre opt-in em gf_client_apply.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

CONFIG_PATH = Path(
    os.environ.get("MAKAICODE_CONFIG_DIR", str(Path.home() / ".config" / "makai"))
) / "gf-tools.json"

DEFAULT_CONTAINER = "GrandFantasia_761_Teste"
RC4_KEY = bytes([101, 97, 115, 121, 102, 117, 110, 0])
SEP = chr(31)
MAIL_ITEM_COLUMNS = "id, item_id, durability, maker, rank, identify, magic, embedded_amount, embedded_id1, embedded_id2, embedded_id3, embedded_id4, embedded_id5, embedded_id6, create_time, due_date, container_index, combo_id, strengthen, cur_maxdurability, bind, player_id, mail_id, lock_pwd, unlock_time, extra_combo_id1, extra_combo_id2, extra_combo_id3, extra_combo_id4, extra_combo_id5, extra_combo_id6, witchcraft, train_type, train_level, train_exp, ride_combo, ride_star_level, ride_point, awake_level, awake_potential, awake_addition, combo_rune_slot, rune_combo_id1, rune_combo_id2, rune_combo_id3, rune_combo_id4, rune_combo_id5".split(", ")
LIN = chr(10)
CR = chr(13)
CRLF = bytes([13, 10])
LF = bytes([10])
SPACES = bytes([32, 13, 10, 9])


# ---------------------------------------------------------------------------
# config e caminhos
# ---------------------------------------------------------------------------
def load_config() -> dict:
    try:
        data = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


CONFIG = load_config()


def cfg(env_name: str, key: str, default: str = "") -> str:
    if os.environ.get(env_name):
        return os.environ[env_name]
    if CONFIG.get(key):
        return str(CONFIG[key])
    return default


def server_data() -> Path:
    return Path(cfg("GF_SERVER_DATA", "server_data"))


def server_db() -> Path:
    return Path(cfg("GF_SERVER_DB", "server_db") or server_data() / "db")


def server_scene() -> Path:
    return Path(cfg("GF_SERVER_SCENE", "server_scene") or server_data() / "scene")


def server_translate() -> Path:
    return Path(cfg("GF_SERVER_TRANSLATE", "server_translate") or server_data() / "Translate")


def panel_home() -> Path:
    return Path(cfg("GF_PANEL_HOME", "panel_home"))


def container() -> str:
    return cfg("GF_CONTAINER", "container", DEFAULT_CONTAINER)


def client_home() -> Path | None:
    """Raiz local do cliente (data/db, data/Translate): GF_CLIENT_ROOT/client_root."""
    value = cfg("GF_CLIENT_ROOT", "client_root")
    return Path(value) if value else None


def updater_base() -> str:
    """Base HTTP do gf-updater, na ordem do painel: env, gf-updater, LAN, loopback."""
    explicit = cfg("GF_UPDATER", "updater")
    cands = ([explicit.rstrip("/")] if explicit else []) + [
        "http://gf-updater:8765",
        "http://192.168.5.6:8765",
        "http://127.0.0.1:8765",
    ]
    for cand in cands:
        try:
            with urllib.request.urlopen(cand + "/api/version", timeout=3):
                return cand
        except (urllib.error.URLError, OSError):
            continue
    return cands[-1]


def pg(env_name: str, key: str, default: str) -> str:
    return cfg(env_name, key, default)


# ---------------------------------------------------------------------------
# leitura de .ini Big5 / .bin RC4
# ---------------------------------------------------------------------------
def rc4(key: bytes, data: bytes) -> bytes:
    state = list(range(256))
    j = 0
    for i in range(256):
        j = (j + state[i] + key[i % len(key)]) & 0xFF
        state[i], state[j] = state[j], state[i]
    out = bytearray()
    i = j = 0
    for byte in data:
        i = (i + 1) & 0xFF
        j = (j + state[i]) & 0xFF
        state[i], state[j] = state[j], state[i]
        out.append(byte ^ state[(state[i] + state[j]) & 0xFF])
    return bytes(out)


def _cjk_runs(text: str) -> int:
    """Maior sequencia continua de caracteres CJK (texto chines real)."""
    best = cur = 0
    for char in text:
        if 0x3400 <= ord(char) <= 0x9FFF or 0xF900 <= ord(char) <= 0xFAFF:
            cur += 1
            best = max(best, cur)
        else:
            cur = 0
    return best


def decode_text(raw: bytes) -> str:
    """Texto do servidor (Big5) ou do painel/cliente (UTF-8/cp1252), linha a linha."""
    try:
        text = raw.decode("utf-8")
        if not any(0x80 <= ord(char) <= 0x9F for char in text):
            return text
    except UnicodeDecodeError:
        pass
    out = []
    for line in raw.splitlines(keepends=True):
        try:
            chinese = line.decode("big5")
        except UnicodeDecodeError:
            out.append(line.decode("cp1252", errors="replace"))
            continue
        if _cjk_runs(chinese) >= 2:
            out.append(chinese)
        else:
            out.append(line.decode("cp1252", errors="replace"))
    return "".join(out)

def read_ini(path: Path) -> str | None:
    """Le .ini texto ou .ini.bin (RC4 easyfun). Prefere o .bin quando e valido."""
    bin_path = path.with_name(path.name + ".bin")
    if bin_path.is_file():
        dec = rc4(RC4_KEY, bin_path.read_bytes())
        head = dec.lstrip(SPACES)
        if head[:1] in (b"|", b"[") or head[:2] in (b"[n",):
            return decode_text(dec)
    if path.is_file():
        return decode_text(path.read_bytes())
    return None


def split_fields(line: str) -> list[str]:
    return line.split("|")


def _fld(fields: list[bytes], index: int) -> str:
    return fields[index].strip().decode("latin-1") if len(fields) > index else ""


def ini_lines(path: Path) -> list[str]:
    text = read_ini(path)
    if text is None:
        raise SystemExit(f"arquivo nao encontrado: {path}")
    return text.splitlines()


def entries_of(path: Path) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    for line in ini_lines(path):
        if not line or line[0] in "|[":
            continue
        fields = split_fields(line)
        out[fields[0]] = fields
    return out


_NAME_CACHE: dict[str, dict[str, list[str]]] = {}


def named_entries(path: Path) -> dict[str, list[str]]:
    """Registro logico por id (S_Npc multi-linha incluso)."""
    key = str(path)
    if key not in _NAME_CACHE:
        if path.name == "S_Npc.ini":
            _NAME_CACHE[key] = npc_records()
        else:
            _NAME_CACHE[key] = entries_of(path)
    return _NAME_CACHE[key]


def npc_records() -> dict[str, list[str]]:
    """S_Npc tem registros logicos multi-linha (nome com quebra). Agrupa."""
    if "npc" in _NAME_CACHE:
        return _NAME_CACHE["npc"]
    records: dict[str, list[str]] = {}
    current: list[str] | None = None
    for line in ini_lines(server_db() / "S_Npc.ini"):
        if re.match("^[0-9]+[|]", line):
            current = [line]
            records[line.split("|", 1)[0]] = current
        elif current is not None and line and not line.startswith("|V"):
            current.append(line)
    _NAME_CACHE["npc"] = records
    return records


def item_name(item_id: str) -> str:
    try:
        entry = named_entries(server_db() / "S_Item.ini").get(item_id)
    except SystemExit:
        return ""
    return entry[9] if entry and len(entry) > 9 else ""


def npc_name(npc_id: str) -> str:
    entry = npc_records().get(npc_id)
    if not entry or len(entry[0].split("|")) < 3:
        return ""
    first = entry[0].split("|")[2]
    rest = []
    for extra in entry[1:]:
        rest.append(extra.split("|")[0])
    return " ".join([first, *rest]).strip()


def scene_section(scene: str, section: str) -> list[str]:
    path = server_scene() / f"{scene}.ini"
    lines = ini_lines(path)
    out: list[str] = []
    inside = False
    for line in lines:
        stripped = line.strip()
        if stripped.startswith("["):
            inside = stripped.rstrip(",").lower() == f"[{section.lower()}]"
            continue
        if inside and stripped:
            out.append(stripped.rstrip(","))
    return out


def scene_npcs(scene: str) -> list[dict]:
    out = []
    for line in scene_section(scene, "npc"):
        f = line.split(",")
        if len(f) < 7:
            continue
        out.append(
            {
                "idx": f[0],
                "npc": f[1],
                "x": f[2],
                "y": f[3],
                "rot": f[4],
                "tag": f[5],
                "nome": f[6],
                "nome_pt": npc_name(f[1]),
            }
        )
    return out


def store_lines() -> dict[int, list[str]]:
    out: dict[int, list[str]] = {}
    for line in ini_lines(server_db() / "S_Store.ini"):
        if not line or line[0] in "|[":
            continue
        f = split_fields(line)
        try:
            out[int(f[0])] = f
        except ValueError:
            continue
    return out


def store_items(shop: int) -> list[dict]:
    f = store_lines().get(shop)
    if not f:
        return []
    out = []
    for i in range(3, len(f) - 2, 3):
        item_id, name, price = f[i], f[i + 1], f[i + 2]
        if not item_id or not item_id.isdigit():
            break
        try:
            price_n = int(price) if price else 0
        except ValueError:
            price_n = 0
        out.append(
            {
                "item": item_id,
                "nome": name,
                "preco": price_n,
                "nome_pt": t_item_name(item_id),
            }
        )
    return out


def t_item_name(item_id: str) -> str:
    path = server_translate() / "T_Item.ini"
    if not path.is_file():
        return ""
    for line in path.read_bytes().splitlines():
        fields = line.split(b"|")
        if len(fields) >= 2 and fields[0] == item_id.encode():
            return decode_text(fields[1])
    return ""


def npc_shop(npc_id: str) -> int | None:
    entry = named_entries(server_db() / "S_Npc.ini").get(npc_id)
    if not entry:
        return None
    for field in "|".join(entry).split("|"):
        match = re.search("Service +3580 +[0-9]+ +([0-9]+)", field)
        if match:
            return int(match.group(1))
    return None


# ---------------------------------------------------------------------------
# banco (docker exec psql)
# ---------------------------------------------------------------------------
class DbError(RuntimeError):
    pass


def db_query(database: str, sql: str) -> list[list[str]]:
    cmd = [
        "docker", "exec", "-e", f"PGPASSWORD={pg('GF_PG_PASSWORD', 'pg_password', 'cas@')}",
        container(),
        "psql", "-h", pg("GF_PG_HOST", "pg_host", "127.0.0.1"),
        "-U", pg("GF_PG_USER", "pg_user", "postgres"),
        "-d", database, "-X", "-q", "-A", "-t", "-F", SEP, "-v", "ON_ERROR_STOP=1", "-c", sql,
    ]
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
    except FileNotFoundError as exc:
        raise DbError(f"docker nao encontrado: {exc}") from exc
    except subprocess.TimeoutExpired as exc:
        raise DbError("consulta ao banco excedeu 60s") from exc
    if proc.returncode != 0:
        raise DbError(proc.stderr.strip() or f"psql saiu com {proc.returncode}")
    rows = []
    for line in proc.stdout.splitlines():
        rows.append(line.split(SEP))
    return rows


def sql_lit(value: str) -> str:
    return "'" + str(value).replace("'", "''") + "'"


def resolve_chars(dest: str) -> tuple[list[dict], str]:
    """Aceita nome de personagem ou login de conta (como o painel)."""
    rows = db_query(
        "gf_gs",
        "select id, given_name, account_id, level from player_characters "
        f"where lower(given_name) = lower({sql_lit(dest)}) order by id",
    )
    chars = [{"id": r[0], "nome": r[1], "conta": r[2], "nivel": r[3]} for r in rows if len(r) >= 4]
    via = "personagem"
    if not chars:
        accounts = db_query(
            "gf_ms", f"select idnum, mid from tb_user where lower(mid) = lower({sql_lit(dest)}) limit 1"
        )
        if accounts and accounts[0][0]:
            account = accounts[0]
            rows = db_query(
                "gf_gs",
                "select id, given_name, account_id, level from player_characters "
                f"where account_id = {int(account[0])} order by id",
            )
            chars = [{"id": r[0], "nome": r[1], "conta": r[2], "nivel": r[3]} for r in rows if len(r) >= 4]
            via = f"conta {account[1]} (id {account[0]})"
    return chars, via


# ---------------------------------------------------------------------------
# helpers de escrita
# ---------------------------------------------------------------------------
def backup(path: Path) -> Path:
    stamp = time.strftime("%Y%m%d-%H%M%S")
    target = path.with_name(path.name + f".bak-{stamp}")
    shutil.copy2(path, target)
    return target


def confirm_token(action: str, payload: dict) -> str:
    import hashlib

    digest = hashlib.sha256((action + json.dumps(payload, sort_keys=True)).encode()).hexdigest()
    return digest[:12]


def write_result(path: Path, bak: Path, old_size: int, new_size: int) -> dict:
    return {
        "ok": True,
        "arquivo": str(path),
        "backup": str(bak),
        "antes": old_size,
        "depois": new_size,
        "aviso": "O servidor de jogo so recarrega .ini ao reiniciar o zone/world.",
    }


def _lines(raw: bytes) -> tuple[list[bytes], bytes]:
    sep = CRLF if CRLF in raw else LF
    return raw.split(sep), sep


def _write_synced(path: Path, raw: bytes) -> dict:
    """Grava o .ini texto e, se existir .ini.bin, regrava o .bin RC4 do MESMO texto."""
    bak = backup(path)
    old_size = path.stat().st_size
    path.write_bytes(raw)
    bin_path = path.with_name(path.name + ".bin")
    if bin_path.is_file():
        backup(bin_path)
        bin_path.write_bytes(rc4(RC4_KEY, raw))
    return write_result(path, bak, old_size, len(raw))


def _field_of(raw_line: bytes, index: int) -> bytes:
    fields = raw_line.split(b"|")
    return fields[index] if len(fields) > index else b""


def item_name_bytes(item_id: str) -> bytes:
    path = server_db() / "S_Item.ini"
    if not path.is_file():
        return b""
    for line in path.read_bytes().splitlines():
        if line.startswith(item_id.encode() + b"|"):
            return _field_of(line, 9)
    return b""


def npc_raw_record(npc_id: str) -> list[bytes]:
    path = server_db() / "S_Npc.ini"
    if not path.is_file():
        return []
    out: list[bytes] = []
    started = False
    for line in path.read_bytes().split(CRLF):
        if line.startswith(npc_id.encode() + b"|"):
            started = True
            out.append(line)
        elif started:
            if not line or re.match(b"^[0-9]+[|]", line):
                break
            out.append(line)
    return out


def _num(value: float) -> str:
    text = f"{value:.6f}".rstrip("0").rstrip(".")
    return text if text else "0"


def _sha16(data: bytes) -> str:
    import hashlib

    return hashlib.sha256(data).hexdigest()[:16]


# ---------------------------------------------------------------------------
# cliente do jogo (C_Npc/T_Npc/T_Dialogue) e publicacao no gf-updater
# ---------------------------------------------------------------------------
def _http(url: str, data: bytes | None = None, timeout: int = 30) -> tuple[int, bytes]:
    request = urllib.request.Request(url, data=data, headers={"User-Agent": "gf-tools"})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read()
    except (urllib.error.URLError, OSError) as exc:
        return 0, str(exc).encode()


def client_get(rel: str) -> tuple[bytes | None, str]:
    """Le arquivo do cliente: copia local de GF_CLIENT_ROOT primeiro, senao /files do updater."""
    home = client_home()
    if home is not None and (home / rel).is_file():
        return (home / rel).read_bytes(), f"local:{(home / rel)}"
    code, body = _http(updater_base() + "/files/" + urllib.parse.quote(rel))
    if code == 200 and body and body != b"File not found in catalog":
        return body, f"updater:{updater_base()}"
    return None, f"ausente (HTTP {code})"


def client_put(rel: str, body: bytes) -> dict:
    """Publica no cliente pelo gf-updater: grava, sobe a versao e reconstroi o catalog.db."""
    url = updater_base() + "/api/cliente-file?path=" + urllib.parse.quote(rel)
    code, response = _http(url, body, timeout=120)
    try:
        out = json.loads(response.decode("utf-8", errors="replace"))
        if not isinstance(out, dict):
            out = {"ok": False, "error": str(out)[:200]}
    except ValueError:
        out = {"ok": False, "error": response.decode("utf-8", errors="replace")[:200]}
    out["http"] = code
    return out


def npc_split(line: bytes) -> list[bytes]:
    """Split por '|' respeitando pares Big5 (0x7C pode ser o 2o byte do caractere)."""
    fields: list[bytes] = []
    current = bytearray()
    index = 0
    size = len(line)
    while index < size:
        byte = line[index]
        if 0x81 <= byte <= 0xFE and index + 1 < size:
            nxt = line[index + 1]
            if 0x40 <= nxt <= 0x7E or 0xA1 <= nxt <= 0xFE:
                current += line[index:index + 2]
                index += 2
                continue
        if byte == 0x7C:
            fields.append(bytes(current))
            current = bytearray()
        else:
            current.append(byte)
        index += 1
    fields.append(bytes(current))
    return fields


def _npc_logical_ids(lines: list[bytes]) -> dict[int, str | None]:
    ids: dict[int, str | None] = {}
    current = None
    for index, line in enumerate(lines):
        if index == 0 or not line:
            ids[index] = None
            continue
        match = re.match(rb"^(\d+)\|", line)
        if match:
            current = match.group(1).decode()
        ids[index] = current
    return ids


def _client_has_npc(raw: bytes, npc_id: str) -> bool:
    sep = CRLF if CRLF in raw else LF
    ids = _npc_logical_ids(raw.split(sep))
    return any(lid == npc_id for lid in ids.values())


def client_npc_sync(npc_id: str, modelo: str, nome: str, base_id: str | None = None) -> list[str]:
    """Sincroniza T_Npc (id|modelo|nome|) e C_Npc (registro de 20 pipes) DO CLIENTE."""
    msgs: list[str] = []
    nome_ascii = nome.encode("ascii", errors="replace").decode().replace("?", "").strip()
    if not nome_ascii:
        nome_ascii = f"NPC {npc_id}"
    nome_lat = nome_ascii.encode("latin-1", errors="replace")
    modelo_b = modelo.encode("latin-1", errors="replace")
    home = client_home()

    raw, fonte = client_get("data/Translate/T_Npc.ini")
    if raw is None:
        msgs.append(f"T_Npc do cliente indisponivel: {fonte}")
    else:
        sep = CRLF if CRLF in raw else LF
        lines = raw.split(sep)
        replaced = False
        for index, line in enumerate(lines):
            fields = line.split(b"|")
            if fields and fields[0] == npc_id.encode():
                model = fields[1] if len(fields) > 1 and fields[1] else modelo_b
                lines[index] = npc_id.encode() + b"|" + model + b"|" + nome_lat + b"|"
                replaced = True
                break
        if not replaced:
            new_line = npc_id.encode() + b"|" + modelo_b + b"|" + nome_lat + b"|"
            if lines and lines[-1] == b"":
                lines.insert(len(lines) - 1, new_line)
            else:
                lines.append(new_line)
        local = (home / "data/Translate/T_Npc.ini") if home else None
        if local is not None and local.is_file():
            backup(local)
            local.write_bytes(sep.join(lines))
            msgs.append(f"T_Npc cliente: {'atualizado' if replaced else 'criado'}")
        else:
            msgs.append("T_Npc cliente: sem copia local (GF_CLIENT_ROOT) - nada gravado")

    raw, fonte = client_get("data/db/C_Npc.ini")
    if raw is None:
        msgs.append(f"C_Npc do cliente indisponivel: {fonte}")
        return msgs
    sep = CRLF if CRLF in raw else LF
    lines = raw.split(sep)
    ids = _npc_logical_ids(lines)
    hit = next((k for k, lid in ids.items() if lid == npc_id), None)
    changed = False
    if hit is not None:
        fields = npc_split(lines[hit])
        if len(fields) > 2:
            if modelo_b:
                fields[1] = modelo_b
            fields[2] = nome_lat
            lines[hit] = b"|".join(fields)
            changed = True
            msgs.append("C_Npc cliente: linha do id atualizada")
    else:
        base = (base_id or "").strip()
        base_lines = [lines[k] for k in range(len(lines)) if ids.get(k) == base] if base else []
        if not base_lines:
            msgs.append("C_Npc cliente: id novo e sem 'base_npc' valido - C_Npc nao alterado")
        else:
            clone = list(base_lines)
            fields = npc_split(clone[0])
            while len(fields) < 21:
                fields.append(b"")
            fields = fields[:21]
            fields[0] = npc_id.encode()
            if modelo_b:
                fields[1] = modelo_b
            fields[2] = nome_lat
            clone[0] = b"|".join(fields)
            total = sum(part.count(b"|") for part in clone)
            if total != 20:
                msgs.append(f"C_Npc cliente: clone com {total} pipes (esperado 20) - C_Npc nao alterado")
            else:
                position = 1
                for k in range(len(lines)):
                    lid = ids.get(k)
                    if lid is not None and int(lid) < int(npc_id):
                        position = k + 1
                lines[position:position] = clone
                changed = True
                msgs.append(f"C_Npc cliente: registro criado (clone de {base})")
    local = (home / "data/db/C_Npc.ini") if home else None
    if changed and local is not None and local.is_file():
        backup(local)
        local.write_bytes(sep.join(lines))
    elif changed:
        msgs.append("C_Npc cliente: sem copia local (GF_CLIENT_ROOT) - nada gravado")
    return msgs


def lookup_files() -> list[Path]:
    """lookup*.ini da traducao: GF_LOOKUP_DIR (env/config), raizes do manifest e cliente."""
    cands: list[Path] = []
    env_dir = cfg("GF_LOOKUP_DIR", "lookup_dir")
    if env_dir:
        cands.append(Path(env_dir))
    roots = cfg("GF_TRADUCAO_ROOTS", "traducao_roots")
    if roots:
        for value in roots.replace(";", ":").split(":"):
            if value.strip():
                cands.append(Path(value.strip()))
    home = client_home()
    if home is not None:
        cands.append(home / "data/Translate/pt")
    out: list[Path] = []
    seen: set[str] = set()
    for folder in cands:
        if not folder.is_dir():
            continue
        for path in sorted(folder.glob("lookup*.ini")):
            key = str(path.resolve())
            if key not in seen:
                seen.add(key)
                out.append(path)
    return out


def lookup_entries(path: Path):
    """Gera (chave_bytes, valor_bytes) do lookup (0x0A->0x0B e 0x7C->0x80 na chave)."""
    raw = path.read_bytes()
    for line in raw.splitlines():
        key, sep, value = line.partition(b"=")
        if not sep:
            key, sep, value = line.partition(b"|")
        if not sep or not key or key[:1] in (b"#", b";", b"["):
            continue
        yield key.replace(b"\x0a", b"\x0b").replace(b"|", b"\x80"), value


def collection_ids() -> set[str]:
    """Ids colecionaveis do S_Collection do servidor (1o campo numerico)."""
    path = server_db() / "S_Collection.ini"
    text = read_ini(path) if path.is_file() else None
    if text is None:
        return set()
    return {
        line.split("|", 1)[0].strip()
        for line in text.splitlines()
        if line.split("|", 1)[0].strip().isdigit()
    }


# ---------------------------------------------------------------------------
# tools
# ---------------------------------------------------------------------------
TOOLS = [
    {
        "name": "gf_char",
        "description": "Consulta personagem/conta no banco do servidor (nome do personagem ou login da conta): nivel, gold, conta, personagens. Somente leitura.",
        "inputSchema": {
            "type": "object",
            "properties": {"dest": {"type": "string", "description": "Nome do personagem ou login da conta"}},
            "required": ["dest"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_inventory",
        "description": "Lista itens do personagem (inventario, equipamento, bolsa e correio pendente) com nome PT. Somente leitura.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "dest": {"type": "string", "description": "Nome do personagem ou login da conta"},
                "limit": {"type": "integer", "minimum": 1, "description": "Maximo de itens por tabela (padrao 100)"},
            },
            "required": ["dest"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_item",
        "description": "Busca item por ID ou por nome (S_Item + T_Item PT): id, nome do servidor e nome PT. Somente leitura.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "id": {"type": "string", "description": "ID do item"},
                "name": {"type": "string", "description": "Trecho do nome (PT ou do servidor)"},
                "limit": {"type": "integer", "minimum": 1, "description": "Maximo de resultados (padrao 30)"},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_npc",
        "description": "Detalha NPC por ID: nome, loja (Service 3580), e spawns nas cenas. Somente leitura.",
        "inputSchema": {
            "type": "object",
            "properties": {"id": {"type": "string", "description": "ID do NPC"}},
            "required": ["id"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_store",
        "description": "Mostra uma loja do S_Store (itens, nomes, precos) ou lista lojas e donos NPC. Somente leitura.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "shop": {"type": "integer", "minimum": 1, "description": "ID da loja (omisso: lista todas, com dono NPC)"},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_scene",
        "description": "Mostra uma cena SXXX: dimensoes, NPCs spawnados (com nome), monstros da secao. Somente leitura.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "scene": {"type": "string", "description": "ID da cena, ex.: S003"},
                "section": {"type": "string", "description": "Secao especifica (npc, mob_patrol_mode, gateway_area...)"},
            },
            "required": ["scene"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_collection",
        "description": "Arquivo de colecao da conta (tabela collection) com nome PT e/ou catalogo do S_Collection. Somente leitura.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "dest": {"type": "string", "description": "Nome do personagem ou login da conta (mostra o arquivo da conta)"},
                "item": {"type": "string", "description": "ID do item no S_Collection"},
                "name": {"type": "string", "description": "Trecho do nome no S_Collection"},
                "limit": {"type": "integer", "minimum": 1, "description": "Maximo de resultados (padrao 50)"},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_collection_audit",
        "description": "Diagnostico do arquivo de fantasias: compara S_Collection x C_Collection x S_Item x C_Item, conta kind vazio e checa o catalog.db do updater. Somente leitura.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "check_updater": {"type": "boolean", "description": "Tambem consulta o catalog.db do gf-updater (padrao true)"},
                "limit": {"type": "integer", "minimum": 1, "description": "Maximo de exemplos por problema (padrao 40)"},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_collection_fix",
        "description": "Preenche kind vazio (col3) com 1 nas linhas principais do S_Collection (servidor) ou C_Collection (cliente). kind=1 nao muda a contagem de tokens, entao a geometria do loader nao quebra. Requer dry_run=false + confirm. O servidor so rele ao reiniciar zone/world; o cliente recebe pelo updater (gf_client_apply).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "target": {"type": "string", "enum": ["S", "C"], "description": "S = S_Collection do servidor (padrao); C = C_Collection do cliente (GF_CLIENT_ROOT)"},
                "only_grouped": {"type": "boolean", "description": "So preenche quando o mesmo grupo (tipo,sub,pag) ja tem outro kind=1 (padrao true; mais seguro)"},
                "dry_run": {"type": "boolean", "description": "So mostra o plano (padrao true)"},
                "confirm": {"type": "string", "description": "Token retornado pelo dry_run para aplicar"},
                "limit": {"type": "integer", "minimum": 1, "description": "Maximo de exemplos na resposta (padrao 20)"},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_send_item",
        "description": "Envia item(ns) e/ou gold pelo correio in-game para personagem/conta, como o painel (player_mail + mailitem). Sem confirm e dry_run: mostra o plano e o token.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "dest": {"type": "string", "description": "Nome do personagem ou login da conta"},
                "items": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "IDs no formato 'ID' ou 'ID xQTD'",
                },
                "gold": {"type": "integer", "minimum": 0, "description": "Gold (so no primeiro e-mail)"},
                "title": {"type": "string", "description": "Titulo do e-mail"},
                "collection": {"type": "boolean", "description": "Tambem registra itens colecionaveis no arquivo da conta (padrao true)"},
                "dry_run": {"type": "boolean", "description": "So mostra o plano (padrao true)"},
                "confirm": {"type": "string", "description": "Token retornado pelo dry_run para aplicar"},
            },
            "required": ["dest", "items"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_client_apply",
        "description": "Publica arquivos do cliente no gf-updater (grava, sobe a versao e reconstroi o catalog.db): a partir do .ini local de GF_CLIENT_ROOT ou do conteudo informado. Requer dry_run=false + confirm.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "files": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Caminhos relativos ao cliente, ex.: data/db/C_Npc.ini",
                },
                "content": {
                    "type": "object",
                    "description": "Opcional: {caminho: texto} para publicar conteudo sem ler o arquivo local",
                },
                "dry_run": {"type": "boolean", "description": "So mostra o plano (padrao true)"},
                "confirm": {"type": "string", "description": "Token retornado pelo dry_run para aplicar"},
            },
            "required": ["files"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_lookup",
        "description": "Consulta o lookup da traducao da Makai.dll (lookup*.ini): texto do jogo -> PT. Fonte por GF_LOOKUP_DIR/GF_TRADUCAO_ROOTS ou cliente. Somente leitura.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "text": {"type": "string", "description": "Texto do jogo (ou trecho) para procurar"},
                "limit": {"type": "integer", "minimum": 1, "description": "Maximo de resultados (padrao 20)"},
            },
            "required": ["text"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_gold",
        "description": "Define ou soma gold do personagem (ou AP/Bonus da conta). Requer dry_run=false + confirm.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "dest": {"type": "string", "description": "Nome do personagem ou login da conta"},
                "gold": {"type": "integer", "minimum": 0, "description": "Novo valor de gold (personagem)"},
                "delta": {"type": "integer", "description": "Soma ao gold atual (personagem)"},
                "ap": {"type": "integer", "minimum": 0, "description": "Novo pvalues da conta"},
                "bonus": {"type": "integer", "minimum": 0, "description": "Novo bonus da conta"},
                "dry_run": {"type": "boolean", "description": "So mostra o plano (padrao true)"},
                "confirm": {"type": "string", "description": "Token retornado pelo dry_run para aplicar"},
            },
            "required": ["dest"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_store_add",
        "description": "Adiciona itens a uma loja do S_Store (cria a loja se nao existir). Requer dry_run=false + confirm.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "shop": {"type": "integer", "minimum": 1, "description": "ID da loja"},
                "items": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "IDs no formato 'ID xPRECO'",
                },
                "dry_run": {"type": "boolean", "description": "So mostra o plano (padrao true)"},
                "confirm": {"type": "string", "description": "Token retornado pelo dry_run para aplicar"},
            },
            "required": ["shop", "items"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gf_spawn_npc",
        "description": "Spawna um NPC existente numa cena ([npc]) e, se pedido, grava o nome PT no T_Npc do servidor. Requer dry_run=false + confirm.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "npc": {"type": "string", "description": "ID do NPC (deve existir no S_Npc)"},
                "scene": {"type": "string", "description": "Cena, ex.: S003"},
                "x": {"type": "number", "description": "Coordenada X"},
                "y": {"type": "number", "description": "Coordenada Y"},
                "rot": {"type": "number", "description": "Rotacao (radianos, padrao 0)"},
                "tag": {"type": "string", "description": "Tag do modelo (padrao: extraida do S_Npc ou N006)"},
                "nome": {"type": "string", "description": "Nome exibido na cena (padrao: nome do NPC)"},
                "nome_pt": {"type": "string", "description": "Se dado, grava id|nome no T_Npc do servidor"},
                "base_npc": {"type": "string", "description": "NPC existente para clonar no C_Npc do cliente quando o id for novo"},
                "client": {"type": "boolean", "description": "Sincroniza T_Npc/C_Npc do cliente em GF_CLIENT_ROOT (publique com gf_client_apply)"},
                "dry_run": {"type": "boolean", "description": "So mostra o plano (padrao true)"},
                "confirm": {"type": "string", "description": "Token retornado pelo dry_run para aplicar"},
            },
            "required": ["npc", "scene", "x", "y"],
            "additionalProperties": False,
        },
    },
]


class ConfirmError(RuntimeError):
    def __init__(self, expected: str) -> None:
        super().__init__(
            "confirm invalido: os parametros mudaram desde o dry_run? "
            f"token esperado para este payload: {expected}"
        )
        self.expected = expected


def _need_confirm(arguments: dict, action: str, payload: dict) -> str | None:
    if arguments.get("dry_run", True) and not arguments.get("confirm"):
        return None
    expected = confirm_token(action, payload)
    given = str(arguments.get("confirm") or "")
    if given and given != expected:
        raise ConfirmError(expected)
    if not given:
        return expected
    return None


def _dry(action: str, payload: dict, token: str) -> dict:
    return {
        "ok": True,
        "dry_run": True,
        "acao": action,
        "plano": payload,
        "confirm": token,
        "instrucao": "repita com dry_run=false e confirm=<token> para aplicar",
    }


def _parse_items(raw_items: list[str]) -> list[tuple[str, int]]:
    out: list[tuple[str, int]] = []
    for raw in raw_items:
        match = re.match("^ *([0-9]+) *(?:[x\u00d7] *([0-9]+))? *$", str(raw))
        if not match:
            raise SystemExit(f"item invalido: {raw!r} (use 'ID' ou 'ID xQTD')")
        qty = int(match.group(2)) if match.group(2) else 1
        out.append((match.group(1), max(1, min(999, qty))))
    return out


def tool_char(arguments: dict) -> dict:
    dest = str(arguments.get("dest") or "").strip()
    if not dest:
        raise SystemExit("gf_char exige 'dest'")
    chars, via = resolve_chars(dest)
    if not chars:
        return {"ok": False, "erro": f"nada encontrado para {dest!r}"}
    details = []
    for ch in chars:
        rows = db_query(
            "gf_gs",
            "select gold, level, account_id, x, y, node_id from player_characters "
            f"where id = {int(ch['id'])}",
        )
        row = rows[0] if rows else []
        details.append(
            {
                **ch,
                "gold": row[0] if len(row) > 0 else None,
                "pos": {"x": row[3], "y": row[4], "node": row[5]} if len(row) > 5 else None,
            }
        )
    accounts = []
    for ch in chars:
        if int(ch["conta"]) not in [a["idnum"] for a in accounts]:
            rows = db_query(
                "gf_ms",
                f"select idnum, mid, pvalues, bonus from tb_user where idnum = {int(ch['conta'])}",
            )
            for row in rows:
                accounts.append({"idnum": row[0], "mid": row[1], "ap": row[2], "bonus": row[3]})
    return {"ok": True, "via": via, "personagens": details, "contas": accounts}


def tool_inventory(arguments: dict) -> dict:
    dest = str(arguments.get("dest") or "").strip()
    if not dest:
        raise SystemExit("gf_inventory exige 'dest'")
    limit = int(arguments.get("limit") or 100)
    chars, via = resolve_chars(dest)
    if not chars:
        return {"ok": False, "erro": f"nada encontrado para {dest!r}"}
    ids = ",".join(str(int(ch["id"])) for ch in chars)
    tables = {
        "inventario": "inventory1",
        "inventario2": "inventory2",
        "equipamento": "equipment1",
        "equipamento2": "equipment2",
        "bolsa": "bags",
    }
    result: dict = {"ok": True, "via": via, "personagens": [ch["nome"] for ch in chars], "itens": {}}
    for label, table in tables.items():
        rows = db_query(
            "gf_gs",
            f"select id, item_id, container_index from {table} where player_id in ({ids}) "
            f"order by id limit {limit}",
        )
        result["itens"][label] = [
            {"id": r[0], "item": r[1], "slot": r[2], "nome": item_name(r[1])} for r in rows if len(r) >= 3
        ]
    mails = db_query(
        "gf_gs",
        "select m.id, m.item_id, m.title, mi.id from player_mail m "
        f"left join mailitem mi on mi.mail_id = m.id where m.receiver_id in ({ids}) "
        f"order by m.id desc limit {limit}",
    )
    result["itens"]["correio"] = [
        {"mail": r[0], "item": r[1], "titulo": r[2], "instancia": r[3], "nome": item_name(r[1])}
        for r in mails
        if len(r) >= 4
    ]
    return result


def tool_item(arguments: dict) -> dict:
    item_id = str(arguments.get("id") or "").strip()
    needle = str(arguments.get("name") or "").strip().lower()
    limit = int(arguments.get("limit") or 30)
    if not item_id and not needle:
        raise SystemExit("gf_item exige 'id' ou 'name'")
    server_names = entries_of(server_db() / "S_Item.ini")
    pt_names: dict[str, str] = {}
    titem = server_translate() / "T_Item.ini"
    if titem.is_file():
        for line in titem.read_bytes().splitlines():
            fields = line.split(b"|")
            if len(fields) >= 2:
                pt_names[fields[0].decode(errors="replace")] = decode_text(fields[1])
    out = []
    for key, fields in server_names.items():
        srv = fields[9] if len(fields) > 9 else ""
        pt = pt_names.get(key, "")
        if item_id and key != item_id:
            continue
        if needle and needle not in srv.lower() and needle not in pt.lower():
            continue
        out.append({"id": key, "nome": srv, "nome_pt": pt})
        if len(out) >= limit:
            break
    return {"ok": True, "itens": out, "total_exibido": len(out)}


def tool_npc(arguments: dict) -> dict:
    npc_id = str(arguments.get("id") or "").strip()
    if not npc_id:
        raise SystemExit("gf_npc exige 'id'")
    record = npc_raw_record(npc_id)
    if not record:
        return {"ok": False, "erro": f"NPC {npc_id} nao existe no S_Npc"}
    head = record[0].decode("big5", errors="replace").split("|")
    info = {
        "id": npc_id,
        "modelo": head[1] if len(head) > 1 else "",
        "nome": npc_name(npc_id),
        "loja": npc_shop(npc_id),
        "linhas": len(record),
    }
    spawns = []
    for path in sorted(server_scene().glob("S*.ini")):
        for entry in scene_npcs(path.stem.upper()):
            if entry["npc"] == npc_id:
                spawns.append({"cena": path.stem.upper(), **entry})
    info["spawns"] = spawns
    t_npc = server_translate() / "T_Npc.ini"
    if t_npc.is_file():
        for line in t_npc.read_bytes().splitlines():
            if line.startswith(npc_id.encode() + b"|"):
                info["nome_t_npc"] = decode_text(line.split(b"|", 1)[1])
                break
    return {"ok": True, "npc": info}


def tool_store(arguments: dict) -> dict:
    shop = arguments.get("shop")
    if shop:
        shop = int(shop)
        items = store_items(shop)
        if not items:
            return {"ok": False, "erro": f"loja {shop} nao existe no S_Store"}
        owners = [
            {"npc": npc_id, "nome": npc_name(npc_id)}
            for npc_id in named_entries(server_db() / "S_Npc.ini")
            if npc_id.isdigit() and npc_shop(npc_id) == shop
        ]
        return {"ok": True, "loja": shop, "donos": owners, "itens": items}
    lines = store_lines()
    shops = []
    for shop_id, fields in sorted(lines.items()):
        n = 0
        for i in range(3, len(fields) - 2, 3):
            if not fields[i] or not fields[i].isdigit():
                break
            n += 1
        owners = [
            npc_id for npc_id in named_entries(server_db() / "S_Npc.ini") if npc_id.isdigit() and npc_shop(npc_id) == shop_id
        ]
        shops.append({"loja": shop_id, "itens": n, "donos": owners})
    return {"ok": True, "total": len(shops), "lojas": shops}


def tool_scene(arguments: dict) -> dict:
    scene = str(arguments.get("scene") or "").strip().upper()
    if not scene:
        raise SystemExit("gf_scene exige 'scene'")
    path = server_scene() / f"{scene}.ini"
    if not path.is_file():
        return {"ok": False, "erro": f"cena {scene} nao encontrada em {server_scene()}"}
    section = arguments.get("section")
    if section:
        return {"ok": True, "cena": scene, "secao": section, "linhas": scene_section(scene, str(section))}
    lines = ini_lines(path)
    dims = None
    sections: list[str] = []
    for line in lines:
        stripped = line.strip()
        if stripped.startswith("["):
            sections.append(stripped.rstrip(","))
        elif dims is None and ".fsm," in stripped:
            dims = stripped
    npcs = scene_npcs(scene)
    mobs = scene_section(scene, "mob_patrol_mode")
    return {
        "ok": True,
        "cena": scene,
        "arquivo": str(path),
        "fsm": dims,
        "secoes": sections,
        "npcs": npcs,
        "total_npcs": len(npcs),
        "monstros_patrulha": len(mobs),
    }


def tool_send_item(arguments: dict) -> dict:
    dest = str(arguments.get("dest") or "").strip()
    if not dest:
        raise SystemExit("gf_send_item exige 'dest'")
    items = _parse_items(arguments.get("items") or [])
    gold = max(0, int(arguments.get("gold") or 0))
    title = str(arguments.get("title") or "Presente do mestre")
    chars, via = resolve_chars(dest)
    if not chars:
        return {"ok": False, "erro": f"nada encontrado para {dest!r}"}
    valid = []
    invalid = []
    for item_id, qty in items:
        name = item_name(item_id)
        if name:
            valid.append((item_id, qty, name))
        else:
            invalid.append(item_id)
    if not valid:
        return {"ok": False, "erro": "nenhum item valido", "invalidos": invalid}
    colecionaveis = collection_ids()
    registra_colecao = bool(arguments.get("collection", True))
    payload = {
        "dest": [ch["id"] for ch in chars],
        "itens": [[i, q] for i, q, _ in valid],
        "gold": gold,
        "titulo": title,
        "collection": registra_colecao,
    }
    token = _need_confirm(arguments, "gf_send_item", payload)
    if token is not None or arguments.get("dry_run", True):
        return {
            **_dry("gf_send_item", payload, confirm_token("gf_send_item", payload)),
            "via": via,
            "personagens": [{"id": ch["id"], "nome": ch["nome"]} for ch in chars],
            "itens": [{"item": i, "qtd": q, "nome": n} for i, q, n in valid],
            "invalidos": invalid,
            "para_o_arquivo": [i for i, _, _ in valid if registra_colecao and i in colecionaveis],
            "nao_colecionaveis": [i for i, _, _ in valid if i not in colecionaveis],
            "observacao": "entrega pelo correio; o jogador precisa relogar para ver a carta",
        }
    now = int(time.time())
    due = now + 30 * 86400
    pre = db_query(
        "gf_gs",
        "SELECT MAX(id) FROM (SELECT id FROM inventory1 UNION ALL SELECT id FROM inventory2 "
        "UNION ALL SELECT id FROM equipment1 UNION ALL SELECT id FROM equipment2 "
        "UNION ALL SELECT id FROM mailitem UNION ALL SELECT id FROM elf_container1 "
        "UNION ALL SELECT id FROM elf_container2 UNION ALL SELECT id FROM collection) u;"
        "SELECT COALESCE(MAX(id),0) FROM player_mail;",
    )
    max_item = int(pre[0][0]) if pre and pre[0][0] else 0
    max_mail = int(pre[1][0]) if len(pre) > 1 and pre[1][0] else 0
    next_mail = max_mail + 1
    next_item = max(max_item + 1, 220000001)
    mail_cols = (
        "(id, receiver_id, sender_id, sender_name, send_time, due_date, title, content, item_id, gold, opened, authoritative)"
    )
    mail_item_cols = "(" + ", ".join(MAIL_ITEM_COLUMNS) + ")"
    inserts: list[str] = []
    first = True
    counts: dict[str, int] = {}
    contas = sorted({int(ch["conta"]) for ch in chars if str(ch["conta"]).isdigit()})
    existentes: set[tuple[int, str]] = set()
    if registra_colecao and contas:
        rows = db_query(
            "gf_gs",
            "select account_id, item_id from collection where account_id in ("
            + ",".join(str(c) for c in contas)
            + ")",
        )
        existentes = {(int(r[0]), r[1]) for r in rows if len(r) >= 2}
    counts_arquivo: dict[str, int] = {}
    for ch in chars:
        char_id = int(ch["id"])
        for item_id, qty, _ in valid:
            for _ in range(qty):
                mail_id = next_mail
                next_mail += 1
                g = gold if first else 0
                first = False
                inserts.append(
                    f"INSERT INTO player_mail {mail_cols} VALUES ({mail_id}, {char_id}, 0, 'GM', "
                    f"{now}, {due}, {sql_lit(title)}, 'Sistema', {int(item_id)}, {g}, 0, 1);"
                )
                iid = next_item
                next_item += 1
                inserts.append(
                    f"INSERT INTO mailitem {mail_item_cols} VALUES "
                    f"({mail_item_values(char_id, mail_id, iid, int(item_id), now, due)});"
                )
                counts[item_id] = counts.get(item_id, 0) + 1
        if registra_colecao:
            for item_id, _qty, _n in valid:
                if item_id not in colecionaveis:
                    continue
                key = (int(ch["conta"]), item_id)
                if key in existentes:
                    continue
                existentes.add(key)
                inserts.append(
                    "INSERT INTO collection (id, item_id, durability, account_id, create_time) "
                    f"VALUES ({next_item}, {int(item_id)}, 1, {int(ch['conta'])}, {now});"
                )
                next_item += 1
                counts_arquivo[item_id] = counts_arquivo.get(item_id, 0) + 1
        inserts.append(f"UPDATE player_characters SET new_mail = 1 WHERE id = {char_id};")
    script = LIN.join(["BEGIN;", "SELECT pg_advisory_xact_lock(774911);", *inserts, "COMMIT;"])
    db_query("gf_gs", script)
    return {
        "ok": True,
        "enviados": counts,
        "arquivo": counts_arquivo,
        "gold": gold,
        "personagens": [ch["nome"] for ch in chars],
        "via": via,
        "observacao": "Se o jogador estiver online, saia e entre de novo para ver a carta.",
    }


def tool_gold(arguments: dict) -> dict:
    dest = str(arguments.get("dest") or "").strip()
    if not dest:
        raise SystemExit("gf_gold exige 'dest'")
    chars, via = resolve_chars(dest)
    if not chars:
        return {"ok": False, "erro": f"nada encontrado para {dest!r}"}
    char_id = int(chars[0]["id"])
    row = db_query("gf_gs", f"select gold, account_id from player_characters where id = {char_id}")[0]
    current = int(row[0]) if row and row[0] else 0
    account = int(row[1]) if len(row) > 1 and row[1] else 0
    new_gold = None
    if arguments.get("gold") is not None:
        new_gold = int(arguments["gold"])
    elif arguments.get("delta") is not None:
        new_gold = current + int(arguments["delta"])
    ap = arguments.get("ap")
    bonus = arguments.get("bonus")
    if new_gold is None and ap is None and bonus is None:
        raise SystemExit("gf_gold exige gold, delta, ap ou bonus")
    payload = {"char": char_id, "gold_atual": current, "gold_novo": new_gold, "ap": ap, "bonus": bonus}
    token = _need_confirm(arguments, "gf_gold", payload)
    if token is not None or arguments.get("dry_run", True):
        return {
            **_dry("gf_gold", payload, confirm_token("gf_gold", payload)),
            "personagem": chars[0]["nome"],
            "gold_atual": current,
            "gold_novo": new_gold if new_gold is not None else current,
            "ap": ap,
            "bonus": bonus,
            "via": via,
        }
    if new_gold is not None:
        db_query("gf_gs", f"UPDATE player_characters SET gold = {new_gold} WHERE id = {char_id}")
    if ap is not None and account:
        db_query("gf_ms", f"UPDATE tb_user SET pvalues = {int(ap)} WHERE idnum = {account}")
    if bonus is not None and account:
        db_query("gf_ms", f"UPDATE tb_user SET bonus = {int(bonus)} WHERE idnum = {account}")
    return {
        "ok": True,
        "personagem": chars[0]["nome"],
        "gold": new_gold if new_gold is not None else current,
        "ap": ap,
        "bonus": bonus,
        "aviso": "Vale no proximo login/restart conforme a tabela.",
    }


def mail_item_values(char_id: int, mail_id: int, iid: int, item_id: int, now: int, due: int) -> str:
    """43 valores na ordem de mail_item_cols."""
    values = {
        "player_id": char_id, "mail_id": mail_id, "id": iid, "lock_pwd": "''", "unlock_time": 0, "item_id": item_id,
        "durability": 1, "maker": "''", "rank": 0, "identify": 1, "magic": 0, "embedded_amount": 0,
        "embedded_id1": -1, "embedded_id2": -1, "embedded_id3": -1, "embedded_id4": -1,
        "embedded_id5": -1, "embedded_id6": -1, "create_time": now, "due_date": due,
        "container_index": 0, "combo_id": 0, "strengthen": 0, "cur_maxdurability": 1, "extra_combo_id1": 0,
        "extra_combo_id2": 0, "extra_combo_id3": 0, "extra_combo_id4": 0, "extra_combo_id5": 0,
        "extra_combo_id6": 0, "bind": 0, "witchcraft": 0, "train_type": 0, "train_level": 0,
        "train_exp": 0, "ride_combo": 0, "ride_star_level": 0, "ride_point": 0,
        "awake_level": 0, "awake_potential": 0, "awake_addition": 0, "combo_rune_slot": 0,
        "rune_combo_id1": 0, "rune_combo_id2": 0, "rune_combo_id3": 0, "rune_combo_id4": 0,
        "rune_combo_id5": 0,
    }
    return ", ".join(values[col] if isinstance(values[col], str) else str(values[col]) for col in MAIL_ITEM_COLUMNS)


def _shop_row(shop: int, triples: list[tuple[str, int]]) -> bytes:
    existing = store_lines().get(shop)
    fields = list(existing) if existing else [str(shop), ""]
    fields = fields[:183] + [""] * max(0, 183 - len(fields))
    end = 3
    while end < len(fields) - 2 and fields[end] and fields[end].isdigit():
        end += 3
    for item_id, price in triples:
        fields[end:end] = [item_id, item_name(item_id), str(price)]
        end += 3
    return "|".join(fields[:183]).encode("big5", errors="replace")


def tool_store_add(arguments: dict) -> dict:
    shop = int(arguments.get("shop") or 0)
    if shop <= 0:
        raise SystemExit("gf_store_add exige 'shop'")
    triples = []
    for raw in arguments.get("items") or []:
        match = re.match("^ *([0-9]+) *(?:[x\u00d7] *([0-9]+))? *$", str(raw))
        if not match:
            raise SystemExit(f"item invalido: {raw!r} (use 'ID xPRECO')")
        item_id = match.group(1)
        if not item_name(item_id):
            raise SystemExit(f"item {item_id} nao existe no S_Item")
        triples.append((item_id, int(match.group(2) or 1)))
    payload = {"shop": shop, "itens": [[i, p] for i, p in triples]}
    token = _need_confirm(arguments, "gf_store_add", payload)
    if token is not None or arguments.get("dry_run", True):
        return {
            **_dry("gf_store_add", payload, confirm_token("gf_store_add", payload)),
            "loja_existe": shop in store_lines(),
            "itens": [{"item": i, "preco": p, "nome": item_name(i)} for i, p in triples],
        }
    path = server_db() / "S_Store.ini"
    lines, sep = _lines(path.read_bytes())
    row = _shop_row(shop, triples)
    replaced = False
    for index, line in enumerate(lines):
        if line.split(b"|", 1)[0] == str(shop).encode():
            lines[index] = row
            replaced = True
            break
    if not replaced:
        insert_at = len(lines)
        for index, line in enumerate(lines):
            head = line.split(b"|", 1)[0]
            if head.isdigit() and int(head) > shop:
                insert_at = index
                break
        lines.insert(insert_at, row)
    result = _write_synced(path, sep.join(lines))
    return {"ok": True, "loja": shop, "linha": "regravada" if replaced else "nova", **result}


def tool_spawn_npc(arguments: dict) -> dict:
    npc_id = str(arguments.get("npc") or "").strip()
    scene = str(arguments.get("scene") or "").strip().upper()
    if not npc_id or not scene:
        raise SystemExit("gf_spawn_npc exige 'npc' e 'scene'")
    record = npc_raw_record(npc_id)
    if not record:
        return {"ok": False, "erro": f"NPC {npc_id} nao existe no S_Npc"}
    head = record[0].decode("big5", errors="replace").split("|")
    modelo = head[1] if len(head) > 1 else ""
    tag = str(arguments.get("tag") or (modelo[:4].upper() if modelo else "N006"))
    x = float(arguments["x"])
    y = float(arguments["y"])
    rot = float(arguments.get("rot") or 0)
    nome = str(arguments.get("nome") or npc_name(npc_id))
    nome_csv = nome.replace(",", " ").replace(CR, " ").replace(LIN, " ")
    payload = {
        "npc": npc_id,
        "scene": scene,
        "x": x,
        "y": y,
        "rot": rot,
        "tag": tag,
        "nome": nome_csv,
        "nome_pt": arguments.get("nome_pt"),
        "client": bool(arguments.get("client")),
        "base_npc": str(arguments.get("base_npc") or ""),
    }
    token = _need_confirm(arguments, "gf_spawn_npc", payload)
    if token is not None or arguments.get("dry_run", True):
        already = [e for e in scene_npcs(scene) if e["npc"] == npc_id]
        if arguments.get("confirm"):
            return _dry("gf_spawn_npc", payload, confirm_token("gf_spawn_npc", payload))
        extra: dict = {"ja_spawnado": already}
        if payload["client"]:
            raw_cli, fonte_cli = client_get("data/db/C_Npc.ini")
            extra["cliente"] = {
                "fonte": fonte_cli,
                "id_no_c_npc": _client_has_npc(raw_cli, npc_id) if raw_cli else None,
                "base_npc": payload["base_npc"] or None,
            }
        return {
            **_dry("gf_spawn_npc", payload, confirm_token("gf_spawn_npc", payload)),
            **extra,
        }
    scene_path = server_scene() / f"{scene}.ini"
    if not scene_path.is_file():
        return {"ok": False, "erro": f"cena {scene} nao encontrada"}
    lines, sep = _lines(scene_path.read_bytes())
    ini_index = None
    for index, line in enumerate(lines):
        if line.strip().lower().rstrip(b",") == b"[npc]":
            ini_index = index
            break
    if ini_index is None:
        return {"ok": False, "erro": f"secao [npc] nao existe em {scene}"}
    negs = []
    old = None
    for index in range(ini_index + 1, len(lines)):
        stripped = lines[index].strip()
        if not stripped or stripped.startswith(b"["):
            break
        fields = stripped.rstrip(b",").split(b",")
        if fields[0].lstrip(b"-").isdigit() and int(fields[0]) < 0:
            negs.append(int(fields[0]))
        if len(fields) > 1 and fields[1] == npc_id.encode():
            old = index
    idx = str(min(negs) - 1 if negs else -1)
    if old is not None:
        idx = lines[old].strip().split(b",")[0].decode()
    nome_bytes = nome_csv.encode("big5", errors="replace")
    parts = [
        idx.encode(),
        npc_id.encode(),
        _num(x).encode(),
        _num(y).encode(),
        _num(rot).encode(),
        tag.encode(),
        nome_bytes,
        b"0",
        b"0",
        b"0",
        b"0",
        b"1",
        b"",
    ]
    spawn = b",".join(parts)
    if old is not None:
        lines[old] = spawn
    else:
        lines.insert(ini_index + 1, spawn)
    result = _write_synced(scene_path, sep.join(lines))
    msgs = [f"Cena {scene}: spawn {'atualizado' if old is not None else 'criado'} em ({_num(x)}, {_num(y)})"]
    if arguments.get("nome_pt"):
        t_npc = server_translate() / "T_Npc.ini"
        t_lines, t_sep = _lines(t_npc.read_bytes())
        new_line = npc_id.encode() + b"|" + str(arguments["nome_pt"]).encode("cp1252", errors="replace") + b"|"
        replaced = False
        for index, line in enumerate(t_lines):
            if line.startswith(npc_id.encode() + b"|"):
                t_lines[index] = new_line
                replaced = True
                break
        if not replaced:
            t_lines.append(new_line)
        bak = backup(t_npc)
        t_npc.write_bytes(t_sep.join(t_lines))
        msgs.append(f"T_Npc.ini: nome PT {'atualizado' if replaced else 'criado'} (backup {bak.name})")
    if payload["client"]:
        # nome do cliente = PT se dado; senao o nome ASCII (o Big5 do servidor nao e latin1)
        nome_cli = str(arguments.get("nome_pt") or "")
        if not nome_cli:
            nome_cli = nome.encode("ascii", errors="replace").decode().replace("?", "").strip() or f"NPC {npc_id}"
        msgs.extend(client_npc_sync(npc_id, modelo, nome_cli, payload["base_npc"] or None))
    return {"ok": True, "mensagens": msgs, **result}


def s_collection() -> dict[str, list[str]]:
    """Catalogo do S_Collection por id (registro principal multi-linha agrupado)."""
    path = server_db() / "S_Collection.ini"
    out: dict[str, list[str]] = {}
    if not path.is_file():
        return out
    current: str | None = None
    for line in ini_lines(path):
        if not line or line[0] in "|$":
            continue
        fields = split_fields(line)
        if fields[0].isdigit():
            current = fields[0]
            out[current] = fields
        elif current is not None:
            out[current].extend(fields)
    return out


def tool_collection(arguments: dict) -> dict:
    dest = str(arguments.get("dest") or "").strip()
    item_id = str(arguments.get("item") or "").strip()
    needle = str(arguments.get("name") or "").strip().lower()
    limit = int(arguments.get("limit") or 50)
    if not dest and not item_id and not needle:
        raise SystemExit("gf_collection exige 'dest', 'item' ou 'name'")
    result: dict = {"ok": True}
    if dest:
        chars, via = resolve_chars(dest)
        if not chars:
            return {"ok": False, "erro": f"nada encontrado para {dest!r}"}
        contas = sorted({int(ch["conta"]) for ch in chars})
        rows = db_query(
            "gf_gs",
            "select id, item_id, account_id from collection where account_id in ("
            + ",".join(str(c) for c in contas)
            + ") order by item_id",
        ) if contas else []
        result.update(
            via=via,
            personagens=[ch["nome"] for ch in chars],
            contas=contas,
            arquivo=[
                {"id": r[0], "item": r[1], "conta": r[2], "nome": item_name(r[1])}
                for r in rows
                if len(r) >= 3
            ],
        )
    catalog = s_collection()
    if item_id or needle:
        found = []
        for key, fields in catalog.items():
            nome = fields[1] if len(fields) > 1 else ""
            if item_id and key != item_id:
                continue
            if needle and needle not in nome.lower():
                continue
            found.append({"id": key, "nome": nome, "campos": len(fields)})
            if len(found) >= limit:
                break
        result["catalogo"] = found
        result["total_exibido"] = len(found)
    elif dest:
        result["total_catalogo"] = len(catalog)
    return result


def tool_lookup(arguments: dict) -> dict:
    text = str(arguments.get("text") or "").strip()
    if not text:
        raise SystemExit("gf_lookup exige 'text'")
    limit = int(arguments.get("limit") or 20)
    needle = text.encode("utf-8", errors="replace").lower()
    files = lookup_files()
    if not files:
        return {"ok": False, "erro": "nenhum lookup*.ini encontrado (defina GF_LOOKUP_DIR ou GF_TRADUCAO_ROOTS)"}
    hits = []
    for path in files:
        for key, value in lookup_entries(path):
            if needle in key.lower() or needle in value.lower():
                hits.append(
                    {
                        "arquivo": str(path),
                        "chave": decode_text(key),
                        "valor": decode_text(value),
                    }
                )
                if len(hits) >= limit:
                    break
        if len(hits) >= limit:
            break
    return {"ok": True, "fonte": [str(p) for p in files], "total": len(hits), "resultados": hits}


def tool_client_apply(arguments: dict) -> dict:
    files = [str(f).replace("\\", "/").lstrip("/") for f in (arguments.get("files") or [])]
    if not files:
        raise SystemExit("gf_client_apply exige 'files'")
    content = arguments.get("content") or {}
    if not isinstance(content, dict):
        raise SystemExit("'content' deve ser um objeto {caminho: texto}")
    home = client_home()
    plano = []
    bodies: dict[str, bytes] = {}
    for rel in files:
        if ".." in rel.split("/"):
            raise SystemExit(f"caminho invalido: {rel}")
        if rel in content:
            body = str(content[rel]).encode("latin-1", errors="replace")
            origem = "conteudo"
        elif home is not None and (home / rel).is_file():
            body = (home / rel).read_bytes()
            origem = f"local:{(home / rel)}"
        else:
            raise SystemExit(f"sem conteudo para {rel}: passe em 'content' ou coloque em GF_CLIENT_ROOT")
        bodies[rel] = body
        plano.append({"arquivo": rel, "origem": origem, "bytes": len(body), "sha256_16": _sha16(body)})
    payload = {"arquivos": [{k: p[k] for k in ("arquivo", "bytes", "sha256_16")} for p in plano]}
    token = _need_confirm(arguments, "gf_client_apply", payload)
    if token is not None or arguments.get("dry_run", True):
        return {
            **_dry("gf_client_apply", payload, confirm_token("gf_client_apply", payload)),
            "updater": updater_base(),
            "arquivos": plano,
            "observacao": "o gf-updater grava no cliente, sobe client-version.txt e reconstroi catalog.db",
        }
    resultados = []
    for rel in files:
        out = client_put(rel, bodies[rel])
        resultados.append({"arquivo": rel, "ok": bool(out.get("ok")), "http": out.get("http"),
                           "clientVersion": out.get("clientVersion"), "erro": out.get("error")})
    return {
        "ok": all(r["ok"] for r in resultados),
        "updater": updater_base(),
        "publicados": resultados,
        "aviso": "o launcher baixa os arquivos na proxima abertura do jogo",
    }


def _catalog_paths(container_name: str) -> set[str] | None:
    candidate = [
        "find / -maxdepth 6 -name catalog.db -path '*data*' 2>/dev/null | head -1",
        "ls /app/data/catalog.db 2>/dev/null",
    ]
    path = ""
    for cmd in candidate:
        rows = db_rows_in_container(container_name, cmd)
        if rows:
            path = rows[0]
            break
    if not path:
        return None
    # o container pode nao ter sqlite3: copia o catalog.db e le no host
    local = Path(tempfile.mkdtemp(prefix="gf-catalog-")) / "catalog.db"
    copy_cmd = ["docker", "cp", f"{container_name}:{path}", str(local)]
    try:
        if subprocess.run(copy_cmd, capture_output=True, timeout=120).returncode != 0:
            return None
        import sqlite3

        with sqlite3.connect(str(local)) as con:
            return {row[0] for row in con.execute("select path from files")}
    except (OSError, sqlite3.Error):
        return None
    finally:
        shutil.rmtree(local.parent, ignore_errors=True)


def db_rows_in_container(container_name: str, script: str) -> list[str]:
    """Roda um script shell no container e devolve as linhas (sem o wrapper psql)."""
    cmd = ["docker", "exec", container_name, "sh", "-c", script]
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return []
    if proc.returncode != 0 and not proc.stdout.strip():
        return []
    return [line for line in proc.stdout.splitlines() if line.strip()]


def _collection_main(path: Path) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    if not path.is_file():
        return out
    for line in ini_lines(path):
        fields = split_fields(line)
        if fields and fields[0].isdigit():
            out[fields[0]] = fields
    return out


def _collection_geometry(path: Path) -> dict:
    """Geometria que o loader do cliente valida: (tokens - 2) % colunas == 0."""
    if not path.is_file():
        return {"ok": False, "erro": f"nao encontrado: {path}"}
    raw = path.read_bytes()
    toks = raw.split(b"|")
    header = 2 if toks and toks[0].strip() == b"V.3" else 0
    cols = 9
    body = len(toks) - header
    return {
        "ok": True,
        "colunas": cols,
        "tokens": len(toks),
        "header": header,
        "resto": body % cols,
        "valido": body % cols == 0,
    }


def _collection_kind_fix(
    path: Path, only_grouped: bool, items: set[str] | None = None
) -> tuple[bytes, list[dict], int]:
    """Preenche kind vazio com 1 nas linhas principais. Devolve (novo_raw, mudancas, total_vazio)."""
    raw = path.read_bytes()
    lines = raw.splitlines(keepends=True)
    groups: set[tuple[str, str, str]] = set()
    if only_grouped:
        for line in lines:
            f = line.split(b"|")
            if f and f[0].strip().isdigit() and len(f) > 6 and f[2].strip() == b"1":
                groups.add((_fld(f, 3), _fld(f, 4), _fld(f, 6)))
    changes: list[dict] = []
    total_empty = 0
    out = []
    for line in lines:
        f = line.split(b"|")
        if f and f[0].strip().isdigit() and len(f) > 2 and f[2].strip() == b"":
            total_empty += 1
            item_id = f[0].strip().decode()
            if items is not None and item_id not in items:
                out.append(line)
                continue
            if only_grouped and (_fld(f, 3), _fld(f, 4), _fld(f, 6)) not in groups:
                out.append(line)
                continue
            f[2] = b"1"
            changes.append({"id": item_id, "nome": decode_text(f[1]) if len(f) > 1 else ""})
            out.append(b"|".join(f))
        else:
            out.append(line)
    return b"".join(out), changes, total_empty


def tool_collection_fix(arguments: dict) -> dict:
    target = str(arguments.get("target") or "S").strip().upper()
    only_grouped = bool(arguments.get("only_grouped", True))
    s_path = server_db() / "S_Collection.ini"
    if target == "S":
        path = s_path
    else:
        home = client_home()
        if home is None:
            return {"ok": False, "erro": "GF_CLIENT_ROOT nao definido"}
        path = home / "data/db/C_Collection.ini"
    if not path.is_file():
        return {"ok": False, "erro": f"nao encontrado: {path}"}
    items = set(entries_of(s_path)) if s_path.is_file() else set()
    new_raw, changes, total_empty = _collection_kind_fix(path, only_grouped, items)
    geo_antes = _collection_geometry(path)
    raw = path.read_bytes()
    toks = new_raw.split(b"|")
    header = 2 if toks and toks[0].strip() == b"V.3" else 0
    geo_depois = {"tokens": len(toks), "resto": (len(toks) - header) % 9, "valido": (len(toks) - header) % 9 == 0}
    payload = {
        "alvo": target,
        "arquivo": path.name,
        "apenas_grupo": only_grouped,
        "preencher": len(changes),
        "sha16_antes": _sha16(raw),
        "sha16_depois": _sha16(new_raw),
    }
    token = _need_confirm(arguments, "gf_collection_fix", payload)
    if token is not None or arguments.get("dry_run", True):
        return {
            **_dry("gf_collection_fix", payload, confirm_token("gf_collection_fix", payload)),
            "kind_vazio_total": total_empty,
            "geometria_antes": geo_antes,
            "geometria_depois": geo_depois,
            "exemplos": changes[:int(arguments.get("limit") or 20)],
            "aviso": "kind=1 nao altera a contagem de tokens: a geometria do loader nao muda.",
        }
    if not changes:
        return {"ok": True, "aplicado": 0, "motivo": "nenhuma linha vazia a preencher com os filtros atuais"}
    result = _write_synced(path, new_raw)
    return {
        "ok": True,
        "alvo": target,
        "preenchidos": len(changes),
        "geometria_depois": geo_depois,
        "exemplos": changes[:int(arguments.get("limit") or 20)],
        **result,
    }


def tool_collection_audit(arguments: dict) -> dict:
    limit = int(arguments.get("limit") or 40)
    s_col = _collection_main(server_db() / "S_Collection.ini")
    s_items = entries_of(server_db() / "S_Item.ini") if (server_db() / "S_Item.ini").is_file() else {}
    home = client_home()
    c_col = _collection_main(home / "data/db/C_Collection.ini") if home else {}
    c_items = (
        entries_of(home / "data/db/C_Item.ini") if home and (home / "data/db/C_Item.ini").is_file() else {}
    )
    sem_kind = [k for k, f in s_col.items() if len(f) > 2 and not f[2].strip()]
    sem_kind_c = [k for k, f in c_col.items() if len(f) > 2 and not f[2].strip()] if c_col else []
    sem_item_s = [k for k in s_col if k not in s_items]
    sem_item_c = [k for k in c_col if k not in c_items] if c_col else []
    so_servidor = sorted(set(s_col) - set(c_col)) if c_col else []
    so_cliente = sorted(set(c_col) - set(s_col)) if c_col else []
    problemas = {
        "kind_vazio_no_S": len(sem_kind),
        "kind_vazio_no_C": len(sem_kind_c),
        "sem_S_Item_no_S": len(sem_item_s),
        "sem_C_Item_no_C": len(sem_item_c),
        "so_no_S_Collection": len(so_servidor),
        "so_no_C_Collection": len(so_cliente),
    }
    geometria = {
        "S_Collection": _collection_geometry(server_db() / "S_Collection.ini"),
        "C_Collection": _collection_geometry(home / "data/db/C_Collection.ini") if home else None,
    }
    updater: dict = {}
    if arguments.get("check_updater", True):
        updater_container = cfg("GF_UPDATER_CONTAINER", "updater_container", "gf-updater")
        paths = _catalog_paths(updater_container)
        if paths is None:
            updater = {"ok": False, "erro": f"catalog.db do updater nao encontrado/legivel no container {updater_container!r}"}
        else:
            updater = {
                "ok": True,
                "C_Collection.ini": any(p.endswith("C_Collection.ini") for p in paths),
                "S_Collection.ini": any(p.endswith("S_Collection.ini") for p in paths),
                "total_arquivos": len(paths),
            }
    return {
        "ok": True,
        "resumo": {
            "S_Collection": len(s_col),
            "C_Collection": len(c_col) or None,
            "S_Item": len(s_items),
            "C_Item": len(c_items) or None,
        },
        "problemas": problemas,
        "geometria": geometria,
        "exemplos": {
            "kind_vazio_no_S": sem_kind[:limit],
            "kind_vazio_no_C": sem_kind_c[:limit],
            "sem_S_Item_no_S": sem_item_s[:limit],
            "so_no_S_Collection": so_servidor[:limit],
        },
        "updater": updater,
        "nota": (
            "uma fantasia so entra no arquivo quando o item existe (S_Item), o kind da S_Collection "
            "nao esta vazio, o cliente tem C_Collection/C_Item atualizados (updater) e o ZoneServer aceita "
            "o PutItemToCollection; efeitos vem da CCollectionAbilityData."
        ),
    }


HANDLERS = {
    "gf_char": tool_char,
    "gf_inventory": tool_inventory,
    "gf_item": tool_item,
    "gf_npc": tool_npc,
    "gf_store": tool_store,
    "gf_scene": tool_scene,
    "gf_collection": tool_collection,
    "gf_collection_audit": tool_collection_audit,
    "gf_collection_fix": tool_collection_fix,
    "gf_send_item": tool_send_item,
    "gf_client_apply": tool_client_apply,
    "gf_gold": tool_gold,
    "gf_lookup": tool_lookup,
    "gf_store_add": tool_store_add,
    "gf_spawn_npc": tool_spawn_npc,
}

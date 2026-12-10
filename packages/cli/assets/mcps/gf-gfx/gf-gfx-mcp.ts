#!/usr/bin/env bun
/**
 * MCP: Grand Fantasia Graphics Analyzer (read-only, safe for end users).
 * Tools: gf_gfx_inventory, gf_gfx_scan, gf_gfx_nif_info, gf_gfx_nif_export_obj,
 *        gf_gfx_nif_deep_batch, gf_gfx_smp_info, gf_gfx_fsm_info.
 * Never modifies client originals. Works from bundled scripts or GF_GFX_LAB.
 */
import fs from "node:fs"
import path from "node:path"
import * as readline from "node:readline"
import { spawnSync } from "node:child_process"

type JsonObject = Record<string, unknown>
type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean }
const here = path.dirname(new URL(import.meta.url).pathname)
const lab = process.env.GF_GFX_LAB || here
const scriptsDir = fs.existsSync(path.join(lab, "scripts")) ? path.join(lab, "scripts") : path.join(here, "scripts")
const pyffi = process.env.GF_GFX_PYFFI || (fs.existsSync(path.join(lab, "tools/pyffi")) ? path.join(lab, "tools/pyffi") : "")
const text = (b: unknown): ToolResult => ({ content: [{ type: "text", text: typeof b === "string" ? b : JSON.stringify(b, null, 2) }] })
const fail = (m: string): ToolResult => ({ content: [{ type: "text", text: m }], isError: true })
const run = (cmd: string, args: string[], env?: Record<string, string>) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", timeout: 600_000, env: { ...process.env, ...env } })
  if (r.error) return fail(String(r.error.message))
  if (r.status !== 0) return fail(((r.stdout || "") + (r.stderr || "")).trim() || "exit=" + r.status)
  return text(((r.stdout || "") + (r.stderr ? "\n[stderr]\n" + r.stderr.trim() : "")).trim() || "(sem saída)")
}
const runPy = (code: string, args: string[] = []) => {
  const env: Record<string, string> = {}
  if (pyffi) env.PYTHONPATH = pyffi
  const r = spawnSync("python3", ["-c", code, ...args], { encoding: "utf8", timeout: 300_000, env: { ...process.env, ...env } })
  if (r.error) return fail(String(r.error.message))
  if (r.status !== 0) return fail(((r.stdout || "") + (r.stderr || "")).trim() || "exit=" + r.status)
  return text((r.stdout || "").trim() || "(sem saída)")
}

const tools = [
  { name: "gf_gfx_inventory", description: "Inventaria cliente GF (contagens/tamanhos por extensão). Read-only.", inputSchema: { type: "object", properties: { root: { type: "string" }, out: { type: "string" } }, required: ["root"] } },
  { name: "gf_gfx_scan", description: "Scan resiliente header-only (smp/fsm/dds/nif-header). JSONL incremental + checkpoint retomável. Nunca para em erro.", inputSchema: { type: "object", properties: { root: { type: "string" }, ext: { type: "array", items: { type: "string" } }, mode: { type: "string" }, out: { type: "string" }, checkpoint: { type: "string" }, limit: { type: "number" } }, required: ["root", "out"] } },
  { name: "gf_gfx_nif_info", description: "Lê cabeçalho/blocos de um NIF/KF via PyFFI (precisa GF_GFX_PYFFI). Read-only.", inputSchema: { type: "object", properties: { file: { type: "string" } }, required: ["file"] } },
  { name: "gf_gfx_nif_export_obj", description: "Exporta geometria NIF para OBJ (cópia em outdir). Nunca altera original.", inputSchema: { type: "object", properties: { file: { type: "string" }, outdir: { type: "string" } }, required: ["file"] } },
  { name: "gf_gfx_nif_deep_batch", description: "Deep-parse NIF/KF via PyFFI em lote (retomável). Registra falhas e continua; saída JSONL.", inputSchema: { type: "object", properties: { pattern: { type: "string", description: "glob/dir de .nif/.kf" }, limit: { type: "number" }, out: { type: "string" }, checkpoint: { type: "string" }, progress_every: { type: "number" } }, required: ["pattern"] } },
  { name: "gf_gfx_smp_info", description: "Parseia SMP2.0 (grid de terreno). Read-only.", inputSchema: { type: "object", properties: { file: { type: "string" } }, required: ["file"] } },
  { name: "gf_gfx_fsm_info", description: "Parseia FSM V20090320 / variante MapEditor. Read-only.", inputSchema: { type: "object", properties: { file: { type: "string" } }, required: ["file"] } },
  { name: "gf_gfx_probe_container", description: "Sonda container proprietário (BSG/XMF). Read-only, header-only.", inputSchema: { type: "object", properties: { file: { type: "string" } }, required: ["file"] } },
  { name: "gf_gfx_bsg_info", description: "Parseia container BSG/BSGBLIB (chunks BLIB). Read-only, heurístico/defensivo.", inputSchema: { type: "object", properties: { file: { type: "string" } }, required: ["file"] } },
]

async function call(name: string, a: JsonObject): Promise<ToolResult> {
  const S = (v: unknown) => typeof v === "string" ? v : ""
  const N = (v: unknown) => typeof v === "number" ? v : undefined
  const script = (n: string) => path.join(scriptsDir, n)
  if (name === "gf_gfx_inventory") {
    const sc = script("inventory.py"); if (!fs.existsSync(sc)) return fail("script ausente: " + sc)
    const out = S(a.out) || path.join(lab, "reports/inventory.json")
    return run("python3", [sc, S(a.root), out])
  }
  if (name === "gf_gfx_scan") {
    const sc = script("gf_scan.py"); if (!fs.existsSync(sc)) return fail("script ausente: " + sc)
    const args = [sc, "--root", S(a.root), "--out", S(a.out)]
    const ext = Array.isArray(a.ext) ? a.ext.filter((x): x is string => typeof x === "string") : []
    if (ext.length) args.push("--ext", ...ext)
    if (S(a.mode)) args.push("--mode", S(a.mode))
    if (S(a.checkpoint)) args.push("--checkpoint", S(a.checkpoint))
    const lim = N(a.limit); if (lim) args.push("--limit", String(lim))
    return run("python3", args)
  }
  if (name === "gf_gfx_nif_info") {
    if (!pyffi) return fail("PyFFI não configurado (defina GF_GFX_PYFFI). Scan header-only: use gf_gfx_scan mode=nif-header.")
    const file = S(a.file)
    return runPy(`import sys,warnings,json
warnings.filterwarnings('ignore')
from pyffi.formats.nif import NifFormat
p=sys.argv[1]; d=NifFormat.Data()
with open(p,'rb') as f: d.read(f)
names={}
for b in d.blocks: names[type(b).__name__]=names.get(type(b).__name__,0)+1
print(json.dumps({"file":p,"version":int(d.header.version),"user_version":int(d.header.user_version),"blocks":len(d.blocks),"roots":len(d.roots),"types":dict(sorted(names.items(),key=lambda kv:-kv[1])[:20])}, ensure_ascii=False))`, [file])
  }
  if (name === "gf_gfx_nif_export_obj") {
    const sc = script("nif_view.py"); if (!fs.existsSync(sc)) return fail("script ausente: " + sc)
    if (!pyffi) return fail("PyFFI não configurado (defina GF_GFX_PYFFI).")
    return run("python3", [sc, S(a.file), S(a.outdir) || path.join(lab, "out/obj")], { PYFFI_PATH: pyffi })
  }
  if (name === "gf_gfx_nif_deep_batch") {
    const sc = script("nif_batch_check.py"); if (!fs.existsSync(sc)) return fail("script ausente: " + sc)
    if (!pyffi) return fail("PyFFI não configurado (defina GF_GFX_PYFFI).")
    const args = [sc, "--pattern", S(a.pattern)]
    const lim = N(a.limit); if (lim) args.push("--limit", String(lim))
    if (S(a.out)) args.push("--out", S(a.out))
    if (S(a.checkpoint)) args.push("--checkpoint", S(a.checkpoint))
    const pe = N(a.progress_every); if (pe) args.push("--progress-every", String(pe))
    return run("python3", args, { PYFFI_PATH: pyffi })
  }
  if (name === "gf_gfx_smp_info") {
    return runPy(`import sys,struct,json
p=sys.argv[1]; d=open(p,'rb').read(); o=0
ml,=struct.unpack_from("<H",d,o); o+=2+ml; magic=d[o-ml:o].decode('latin-1','ignore')
nl,=struct.unpack_from("<H",d,o); o+=2+nl; name=d[o-nl:o].decode('latin-1','ignore')
zero,w,h,const,kind=struct.unpack_from("<IHHHH",d,o); o+=12
print(json.dumps({"file":p,"magic":magic,"name":name,"width":w,"height":h,"kind":kind,"data":len(d)-o,"expected":w*h,"ok":len(d)-o==w*h and magic=="SMP2.0"}, ensure_ascii=False))`, [S(a.file)])
  }
  if (name === "gf_gfx_probe_container") {
    const sc = script("probe_bsg_xmf.py"); if (!fs.existsSync(sc)) return fail("script ausente: " + sc)
    return run("python3", [sc, S(a.file)])
  }
  if (name === "gf_gfx_bsg_info") {
    const sc = script("bsg_parse.py"); if (!fs.existsSync(sc)) return fail("script ausente: " + sc)
    return run("python3", [sc, S(a.file)])
  }
  if (name === "gf_gfx_fsm_info") {
    return runPy(`import sys,struct,json,os
p=sys.argv[1]; d=open(p,'rb').read()
magic=d[:4].decode('latin-1','ignore'); ver=d[4:13].decode('latin-1','ignore')
size=len(d)
if magic=='FSM ':
  count,=struct.unpack_from('<I',d,0x54); o=0x58; chunks=[]
  for _ in range(count):
    tag=d[o:o+4]; ln,=struct.unpack_from('<I',d,o+4)
    if tag!=b'HM0 ' or o+8+ln>len(d): break
    chunks.append({"tag":tag.decode('latin-1'),"len":ln}); o+=8+ln; break
  rec_count,=struct.unpack_from('<I',d,o); rec_size=(len(d)-(o+4))//rec_count if rec_count else 0
  print(json.dumps({"file":p,"variant":"FSM","version":ver,"chunks":chunks,"record_count":rec_count,"record_size":rec_size,"size":size,"ok":True}, ensure_ascii=False))
elif d.startswith(b'Exported Using MapEd'):
  idx=d.find(b'HM0 ')
  print(json.dumps({"file":p,"variant":"MapEditor","hm0_offset":idx,"size":size,"ok":idx>=0}, ensure_ascii=False))
else:
  print(json.dumps({"file":p,"variant":"unknown","size":size,"ok":False}, ensure_ascii=False))`, [S(a.file)])
  }
  return fail("tool desconhecida: " + name)
}

const server = { name: "gf-gfx", version: "1.0.0" }
function ok(id: unknown, result: unknown) { return { jsonrpc: "2.0", id, result } }
function err(id: unknown, code: number, message: string) { return { jsonrpc: "2.0", id, error: { code, message } } }
async function handle(msg: any) {
  const { id, method, params } = msg || {}
  if (method === "initialize") return ok(id, { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: server })
  if (method === "notifications/initialized" || method === "ping") return id === undefined ? null : ok(id, {})
  if (method === "tools/list") return ok(id, { tools })
  if (method === "tools/call") {
    const name = String(params?.name || ""); const args = (params?.arguments || {}) as JsonObject
    try { return ok(id, await call(name, args)) } catch (e: any) { return ok(id, fail(String(e?.message || e))) }
  }
  if (id === undefined) return null
  return err(id, -32601, "Method not found: " + method)
}
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity })
for await (const line of rl) {
  if (!line.trim()) continue
  let msg: any; try { msg = JSON.parse(line) } catch { continue }
  const res = await handle(msg); if (res) process.stdout.write(JSON.stringify(res) + "\n")
}

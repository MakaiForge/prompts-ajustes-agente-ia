#!/usr/bin/env bun
/**
 * eng-tools MCP (Makai fork) — Engineering Toolkit / Tool Registry / Capability discovery.
 * Read-only probes (which/version). No installs, no privileged actions, no destructive commands.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import os from "node:os"
import { spawnSync } from "node:child_process"
import readline from "node:readline"

type JsonObject = Record<string, unknown>
type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean }
const text = (body: unknown): ToolResult => ({ content: [{ type: "text", text: typeof body === "string" ? body : JSON.stringify(body, null, 2) }] })
const fail = (msg: string): ToolResult => ({ content: [{ type: "text", text: msg }], isError: true })
const isObj = (v: unknown): v is JsonObject => typeof v === "object" && v !== null && !Array.isArray(v)

const DATA = process.env.MAKAICODE_DATA_DIR
  ? path.resolve(process.env.MAKAICODE_DATA_DIR)
  : path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "makai")

const REGISTRY: Array<any> = [
  // Linux / diagnostics
  {id:"btop", cat:"linux", kind:"cli", bin:["btop"], desc:"Monitor de processos/recursos (TUI)", url:"https://github.com/aristocratos/btop", license:"Apache-2.0"},
  {id:"glances", cat:"linux", kind:"cli", bin:["glances"], desc:"Monitor de sistema/telemetria", url:"https://github.com/nicolargo/glances", license:"LGPL-3.0"},
  {id:"nvtop", cat:"linux", kind:"cli", bin:["nvtop"], desc:"Monitor GPU", url:"https://github.com/Syllo/nvtop", license:"GPL-3.0"},
  {id:"kmon", cat:"linux", kind:"cli", bin:["kmon"], desc:"Monitor de módulos kernel", url:"https://github.com/orhun/kmon", license:"GPL-3.0"},
  {id:"bpftrace", cat:"linux-kernel", kind:"cli", bin:["bpftrace"], desc:"Tracing eBPF", url:"https://github.com/iovisor/bpftrace", license:"Apache-2.0"},
  {id:"drgn", cat:"linux-kernel", kind:"cli", bin:["drgn"], desc:"Debugger/inspector do kernel", url:"https://github.com/osandov/drgn", license:"LGPL-2.1"},
  {id:"rg", cat:"dev", kind:"cli", bin:["rg"], desc:"Busca rápida em código (ripgrep)", url:"https://github.com/BurntSushi/ripgrep", license:"MIT/Unlicense"},
  {id:"git", cat:"dev", kind:"cli", bin:["git"], desc:"Controle de versão", url:"https://git-scm.com/", license:"GPL-2.0"},
  {id:"difft", cat:"dev", kind:"cli", bin:["difft"], desc:"Diff estrutural", url:"https://github.com/Wilfred/difftastic", license:"MIT"},
  // kernel
  {id:"make", cat:"kernel", kind:"cli", bin:["make"], desc:"Build tool (Kbuild)", url:"https://www.gnu.org/software/make/", license:"GPL-3.0"},
  {id:"gcc", cat:"kernel", kind:"cli", bin:["gcc"], desc:"Compilador C (kernel/userspace)", url:"https://gcc.gnu.org/", license:"GPL"},
  {id:"clang", cat:"kernel", kind:"cli", bin:["clang"], desc:"Compilador LLVM", url:"https://clang.llvm.org/", license:"Apache-2.0"},
  {id:"pahole", cat:"kernel", kind:"cli", bin:["pahole"], desc:"BTF/struct info (pahole)", url:"https://git.kernel.org/pub/scm/devel/pahole/pahole.git/", license:"GPL-2.0"},
  // proton/wine
  {id:"wine", cat:"wine", kind:"cli", bin:["wine"], desc:"Wine runtime", url:"https://www.winehq.org/", license:"LGPL-2.1"},
  {id:"wine64", cat:"wine", kind:"cli", bin:["wine64"], desc:"Wine 64-bit", url:"https://www.winehq.org/", license:"LGPL-2.1"},
  {id:"winetricks", cat:"wine", kind:"cli", bin:["winetricks"], desc:"Dependências prefix Wine", url:"https://github.com/Winetricks/winetricks", license:"LGPL-2.1"},
  {id:"protontricks", cat:"wine", kind:"cli", bin:["protontricks"], desc:"Gerencia prefixos Proton", url:"https://github.com/Matoking/protontricks", license:"GPL-3.0"},
  {id:"umu-run", cat:"wine", kind:"cli", bin:["umu-run"], desc:"UMU launcher/compat runner", url:"https://github.com/Open-Wine-Components/umu-launcher", license:"GPL-3.0"},
  {id:"gamescope", cat:"wine", kind:"cli", bin:["gamescope"], desc:"Microcompositor/gaming", url:"https://github.com/ValveSoftware/gamescope", license:"BSD-2-Clause"},
  {id:"mangohud", cat:"wine", kind:"cli", bin:["mangohud"], desc:"Overlay métricas", url:"https://github.com/flightlessmango/MangoHud", license:"MIT"},
  {id:"vulkaninfo", cat:"wine", kind:"cli", bin:["vulkaninfo"], desc:"Info Vulkan", url:"https://github.com/KhronosGroup/Vulkan-Tools", license:"Apache-2.0"},
  // web
  {id:"node", cat:"web", kind:"cli", bin:["node"], desc:"Node.js runtime", url:"https://nodejs.org/", license:"MIT"},
  {id:"bun", cat:"web", kind:"cli", bin:["bun"], desc:"Bun runtime", url:"https://bun.sh/", license:"MIT"},
  {id:"playwright", cat:"web", kind:"cli", bin:["playwright","npx"], desc:"Browser automation/tests", url:"https://github.com/microsoft/playwright", license:"Apache-2.0"},
  {id:"lighthouse", cat:"web", kind:"cli", bin:["lighthouse"], desc:"Auditoria web", url:"https://github.com/GoogleChrome/lighthouse", license:"Apache-2.0"},
  // reverse/assets
  {id:"ghidra", cat:"re", kind:"gui/cli", bin:["ghidraRun","analyzeHeadless"], desc:"Reverse engineering suite", url:"https://github.com/NationalSecurityAgency/ghidra", license:"Apache-2.0"},
  {id:"die", cat:"re", kind:"cli", bin:["diec","die"], desc:"Detect It Easy", url:"https://github.com/horsicq/Detect-It-Easy", license:"MIT"},
  {id:"nifskope", cat:"re", kind:"gui", bin:["nifskope"], desc:"NIF viewer/editor", url:"https://github.com/niftools/nifskope", license:"BSD-3-Clause"},
  {id:"blender", cat:"re", kind:"gui", bin:["blender"], desc:"3D/model pipeline", url:"https://www.blender.org/", license:"GPL-2.0+"},
  // ai local
  {id:"ollama", cat:"ai", kind:"cli/service", bin:["ollama"], desc:"Local model runtime", url:"https://github.com/ollama/ollama", license:"MIT"},
  {id:"llama-cli", cat:"ai", kind:"cli", bin:["llama-cli","llama.cpp"], desc:"llama.cpp inference", url:"https://github.com/ggml-org/llama.cpp", license:"MIT"},
  {id:"comfyui", cat:"ai", kind:"service", bin:["comfyui"], desc:"Image generation workflows", url:"https://github.com/comfyanonymous/ComfyUI", license:"GPL-3.0"},
];

const TOOLS = [
  { name: "eng_tool_registry", description: "Lista o registro de ferramentas de engenharia (curado) + status de detecção local (installed/missing) sem instalar nada.", inputSchema: { type: "object", properties: { category: { type: "string" }, detect: { type: "boolean" } } } },
  { name: "eng_detect_tools", description: "Detecta ferramentas no PATH (which + versão quando possível). Read-only.", inputSchema: { type: "object", properties: { names: { type: "array", items: { type: "string" } } } } },
  { name: "eng_capability_map", description: "Mapeia capacidades do Makai (MCPs/agents/assets) e ferramentas locais relevantes para uma categoria.", inputSchema: { type: "object", properties: { root: { type: "string" }, category: { type: "string" } } } },
  { name: "eng_workflow_templates", description: "Retorna templates de workflow (dados) para tarefas comuns (web audit, proton diag, kernel review, gf gfx, repo audit).", inputSchema: { type: "object", properties: { name: { type: "string" } } } },
  { name: "eng_tool_recommend", description: "Recomenda MCPs/ferramentas existentes no Makai para uma tarefa (não cria sistemas paralelos).", inputSchema: { type: "object", properties: { task: { type: "string" } }, required: ["task"] } },
];

function which(cmd: string) {
  const r = spawnSync(process.platform === "win32" ? "where" : "which", [cmd], { encoding: "utf8", timeout: 5000 });
  const p = (r.stdout || "").trim().split("\n").filter(Boolean)[0] || null;
  return { present: r.status === 0 && !!p, path: p };
}
function version(cmd: string) {
  const r = spawnSync(cmd, ["--version"], { encoding: "utf8", timeout: 5000 });
  const out = ((r.stdout || "") + "\n" + (r.stderr || "")).trim().split("\n").filter(Boolean)[0] || null;
  return out;
}
function detectEntry(e: any) {
  const bins = e.bin || [];
  let found: any = null;
  for (const b of bins) { const w = which(b); if (w.present) { found = { bin: b, ...w, version: version(b) }; break; } }
  return { ...e, status: found ? "installed" : "missing", detected: found };
}
function loadCatalog() {
  const p = path.join(DATA, "mcp", "managed.json");
  try { return JSON.parse(readFileSync(p, "utf8")); } catch { return null; }
}
function listMcpAssets(root: string) {
  const dir = path.join(root, "packages/cli/assets/mcps");
  try { return readdirSync(dir).sort(); } catch { return []; }
}

const WORKFLOWS: Record<string, any> = {
  "web-audit": { name:"web-audit", steps:["Detectar stack/projeto","Rodar dev_diagnostics/dev_audit_project","Usar web-dev (Lighthouse MCP) para URL","Usar web-tools/playwright para navegação/rede/console","Gerar relatório com evidências"] },
  "proton-diagnose": { name:"proton-diagnose", steps:["Detectar binário/prefixo/AppID","wine-tools: wine_detect/wine_prefix_info/protontricks_detect","linux: processos/logs/GPU","Coletar logs e variáveis","Sugerir correção com confirmação antes de alterar"] },
  "kernel-review": { name:"kernel-review", steps:["Identificar fonte/.config","Inspecionar Kconfig/depends (read-only)","Comparar configs","Rodar build autorizado","Analisar logs/falhas","Registrar resultado"] },
  "gf-gfx": { name:"gf-gfx", steps:["Inventário (gf_gfx_inventory)","Scan resiliente (gf_gfx_scan)","Deep NIF (gf_gfx_nif_deep_batch) checkpoint","Export OBJ (gf_gfx_nif_export_obj)","Validar/relatar; nunca modificar cliente original"] },
  "repo-audit": { name:"repo-audit", steps:["dev_audit_project","dev_repo_map","dev_search_symbols","dev_diagnostics","dev_tool_registry/status","Registrar memória/learning com evidência"] },
};

async function handle(name: string, args: JsonObject): Promise<ToolResult> {
  switch (name) {
    case "eng_tool_registry": {
      const cat = args.category ? String(args.category) : null;
      const detect = args.detect !== false;
      let items = REGISTRY.filter(x => !cat || x.cat === cat);
      const out = detect ? items.map(detectEntry) : items;
      const summary = { total: out.length, installed: out.filter((x:any)=>x.status==="installed").length, missing: out.filter((x:any)=>x.status==="missing").length };
      return text({ category: cat, summary, tools: out });
    }
    case "eng_detect_tools": {
      const names = Array.isArray(args.names) ? args.names.map(String) : [];
      const items = (names.length ? REGISTRY.filter(r=>names.includes(r.id) || r.bin.some((b:string)=>names.includes(b))) : REGISTRY).map(detectEntry);
      return text({ tools: items });
    }
    case "eng_capability_map": {
      const root = args.root ? path.resolve(String(args.root)) : process.cwd();
      const category = args.category ? String(args.category) : "all";
      const mcps = listMcpAssets(root);
      const managed = loadCatalog();
      const rec: Record<string,string[]> = {
        linux:["linux","makai-forger-system"],
        kernel:["linux","dev-intel"],
        wine:["wine-tools","makai-forger-proton","linux"],
        web:["web-tools","web-dev","code-quality","computer","dev-intel"],
        gui:["computer","linux"],
        ai:["dev-intel","web-tools"],
        re:["ghidra","gdb","rea","gf-gfx","port-tools","dev-intel"],
        gf:["gf-gfx","gf-tools","dev-intel"],
        dev:["dev-intel","code-quality","web-dev","fork-tools"]
      };
      return text({ root, category, existing_mcps: mcps, recommended_mcps: rec[category] || rec.dev, managed_mcp_file: path.join(DATA,"mcp","managed.json"), managed_present: !!managed, note:"Reutiliza MCPs existentes; não cria gerenciador paralelo." });
    }
    case "eng_workflow_templates": {
      if (args.name) {
        const w = WORKFLOWS[String(args.name)];
        if (!w) return fail("workflow desconhecido: " + args.name + " (disponíveis: " + Object.keys(WORKFLOWS).join(", ") + ")");
        return text(w);
      }
      return text({ workflows: Object.values(WORKFLOWS) });
    }
    case "eng_tool_recommend": {
      const task = String(args.task||"").toLowerCase();
      const picks: string[] = [];
      const add=(...x:string[])=>x.forEach(i=>{ if(!picks.includes(i)) picks.push(i); });
      if (/proton|wine|prefix|steam|umu|dxvk|vkd3d|jogo/.test(task)) add("wine-tools","makai-forger-proton","linux");
      if (/web|site|lighthouse|seo|acess|browser|playwright/.test(task)) add("web-tools","web-dev","code-quality","computer");
      if (/kernel|kconfig|bpf|drgn|boot|driver/.test(task)) add("linux","dev-intel");
      if (/ghidra|revers|binari|elf|pe|apk|firmware/.test(task)) add("ghidra","rea","gdb","fork-tools");
      if (/gf|grand fantasia|nif|smp|fsm|dds/.test(task)) add("gf-gfx","gf-tools");
      if (/codigo|repo|bug|lint|diagnostic|memory|memoria|refactor/.test(task)) add("dev-intel","code-quality");
      if (picks.length===0) add("dev-intel","linux","web-tools");
      return text({ task, recommended_mcps: picks, note:"Seleção contextual; ative só o necessário (mcp_focus/keep)." });
    }
    default: return fail("tool desconhecida: " + name);
  }
}

const server = { name: "eng-tools", version: "1.0.0", protocolVersion: "2024-11-05", capabilities: { tools: {} } };
function send(msg: unknown) { process.stdout.write(JSON.stringify(msg) + "\n"); }
async function onMessage(msg: any) {
  const { id, method, params } = msg || {};
  if (method === "initialize") return send({ jsonrpc: "2.0", id, result: { protocolVersion: server.protocolVersion, capabilities: server.capabilities, serverInfo: { name: server.name, version: server.version } } });
  if (method === "notifications/initialized" || method === "ping") { if (id !== undefined) send({ jsonrpc: "2.0", id, result: {} }); return; }
  if (method === "tools/list") return send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  if (method === "tools/call") {
    const name = params?.name; const a = isObj(params?.arguments) ? params.arguments : {};
    try { return send({ jsonrpc: "2.0", id, result: await handle(String(name), a) }); }
    catch (e: any) { return send({ jsonrpc: "2.0", id, result: fail(String(e?.message || e)) }); }
  }
  if (id !== undefined) send({ jsonrpc: "2.0", id, error: { code: -32601, message: "method not found: " + method } });
}
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => { if (!line.trim()) return; try { onMessage(JSON.parse(line)); } catch {} });

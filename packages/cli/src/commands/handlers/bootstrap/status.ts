import { EOL } from "node:os"
import { existsSync } from "node:fs"
import path from "node:path"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

export default Runtime.handler(
  Commands.commands.bootstrap.commands.status,
  Effect.fn("cli.bootstrap.status")(function* (input) {
    const { readBootstrapState, readBootstrapProgress, getDataHome, getConfigHome, resolveAssetsRoot } = yield* Effect.promise(() => import("../../../bootstrap"))
    const state = readBootstrapState()
    const progress = readBootstrapProgress()
    const dataHome = getDataHome()
    const configHome = getConfigHome()
    const assetsRoot = yield* Effect.promise(() => resolveAssetsRoot().catch(() => undefined))
    const checks: Array<[string, string]> = [
      ["agents_md", path.join(configHome, "AGENTS.md")],
      ["knowledge_dir", path.join(configHome, "knowledge")],
      ["knowledge_index", path.join(configHome, "knowledge", "INDEX.md")],
      ["knowledge_selector", path.join(configHome, "knowledge", "selector.md")],
      ["opencode_config", path.join(configHome, "opencode.jsonc")],
      ["mcp_index", path.join(configHome, "mcp-index.json")],
      ["managed_mcp", path.join(dataHome, "mcp", "managed.json")],
      ["bootstrap_state_file", path.join(dataHome, "state", "bootstrap.json")],
    ]
    const { resolveMcpPythonRuntime } = yield* Effect.promise(() => import("../../../services/mcp-python-runtime"))
    const py = resolveMcpPythonRuntime({ persist: true })
    const resources = [
      ...checks.map(([name, file]) => ({ name, path: file, ok: existsSync(file) })),
      { name: "uv", path: py.uv ?? "", ok: !!py.uv },
      { name: "mcp_python_venv", path: py.venvPython ?? "", ok: !!py.venvVersion?.startsWith(py.required + ".") },
      { name: "mcp_linux_server", path: py.linuxMcpServer ?? "", ok: !!py.linuxMcpServer },
      { name: "mcp_python_runtime", path: "", ok: py.ok, detail: py.detail },
    ]
    if (input.json) {
      process.stdout.write(JSON.stringify({ dataHome, configHome, assetsRoot: assetsRoot ?? null, state, progress, resources, pythonRuntime: py }, null, 2) + EOL)
      return
    }
    const lines: string[] = []
    lines.push(`data_home ${dataHome}`)
    lines.push(`config_home ${configHome}`)
    lines.push(`assets_root ${assetsRoot ?? "missing"}`)
    if (!state) {
      lines.push("bootstrap_state missing")
    } else {
      lines.push(`bootstrap_version ${state.version}`)
      lines.push(`installed_at ${state.installedAt}`)
      lines.push(`updated_at ${state.updatedAt}`)
      for (const [id, c] of Object.entries(state.components)) {
        lines.push(`${c.ok ? "ok" : c.skipped ? "skip" : "fail"} ${id}${c.detail ? ` ${c.detail}` : ""}`)
      }
    }
    for (const r of checks) lines.push(`${existsSync(r[1]) ? "ok" : "missing"} resource ${r[0]} ${r[1]}`)
    lines.push(`${py.uv ? "ok" : "missing"} resource uv ${py.uv ?? "not-found"}`)
    lines.push(`${py.venvVersion?.startsWith(py.required + ".") ? "ok" : "missing"} resource mcp_python_venv ${py.venvVersion ?? "missing"} ${py.venvPython ?? ""}`.trim())
    lines.push(`${py.linuxMcpServer ? "ok" : "missing"} resource mcp_linux_server ${py.linuxMcpServer ?? "not-found"}`)
    lines.push(`${py.ok ? "ok" : "fail"} resource mcp_python_runtime ${py.detail}`)
    if (progress) lines.push(`last_progress ${progress.percent ?? "?"}% ${progress.phase ?? ""} ${progress.type} ${progress.component ?? ""} ${progress.status ?? ""} ${progress.message ?? ""}`.trim())
    process.stdout.write(lines.join(EOL) + EOL)
  }),
)

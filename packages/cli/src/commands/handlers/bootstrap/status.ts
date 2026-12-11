import { EOL } from "node:os"
import { existsSync } from "node:fs"
import path from "node:path"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

export default Runtime.handler(
  Commands.commands.bootstrap.commands.status,
  Effect.fn("cli.bootstrap.status")(function* () {
    const { readBootstrapState, readBootstrapProgress, getDataHome, getConfigHome, resolveAssetsRoot } = yield* Effect.promise(() => import("../../../bootstrap"))
    const state = readBootstrapState()
    const progress = readBootstrapProgress()
    const dataHome = getDataHome()
    const configHome = getConfigHome()
    const assetsRoot = yield* Effect.promise(() => resolveAssetsRoot().catch(() => undefined))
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
    for (const [name, file] of checks) lines.push(`${existsSync(file) ? "ok" : "missing"} resource ${name} ${file}`)
    const mcpPyRoot = path.join(dataHome, "mcps", "mcp-python")
    const vpy = path.join(mcpPyRoot, "venv", "bin", "python")
    const uv = process.env.MAKAICODE_UV && existsSync(process.env.MAKAICODE_UV) ? process.env.MAKAICODE_UV : (Bun.which("uv") ?? [path.join(process.env.HOME ?? "", ".local", "bin", "uv"), path.join(process.env.HOME ?? "", ".cargo", "bin", "uv")].find((c) => existsSync(c)))
    lines.push(`${uv ? "ok" : "missing"} resource uv ${uv ?? "not-found"}`)
    if (existsSync(vpy)) {
      const r = Bun.spawnSync([vpy, "-c", "import sys; print('.'.join(map(str,sys.version_info[:3])))"], { stdout: "pipe", stderr: "ignore" })
      const ver = new TextDecoder().decode(r.stdout).trim()
      lines.push(`${r.exitCode === 0 && ver.startsWith("3.10.") ? "ok" : "fail"} resource mcp_python_venv ${ver || "unknown"} ${vpy}`)
    } else {
      lines.push(`missing resource mcp_python_venv ${vpy}`)
    }
    if (progress) lines.push(`last_progress ${progress.percent ?? "?"}% ${progress.phase ?? ""} ${progress.type} ${progress.component ?? ""} ${progress.status ?? ""} ${progress.message ?? ""}`.trim())
    process.stdout.write(lines.join(EOL) + EOL)
  }),
)

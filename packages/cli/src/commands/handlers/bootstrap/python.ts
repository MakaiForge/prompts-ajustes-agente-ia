import { EOL } from "node:os"
import { existsSync } from "node:fs"
import path from "node:path"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

function which(name: string) {
  return Bun.which(name) ?? [path.join(process.env.HOME ?? "", ".local", "bin", name), path.join(process.env.HOME ?? "", ".cargo", "bin", name), path.join(process.env.HOME ?? "", ".pyenv", "bin", name)].find((c) => existsSync(c))
}

export default Runtime.handler(
  Commands.commands.bootstrap.commands.python,
  Effect.fn("cli.bootstrap.python")(function* () {
    const data = process.env.MAKAICODE_DATA_DIR ?? path.join(process.env.XDG_DATA_HOME ?? path.join(process.env.HOME ?? "", ".local", "share"), "makai")
    const root = path.join(data, "mcps", "mcp-python")
    const candidates = [
      path.join(root, "bin", "mcp-python-setup.sh"),
      path.join(process.cwd(), "packages", "cli", "assets", "scripts", "mcp-python-setup.sh"),
    ]
    const setup = candidates.find((p) => existsSync(p))
    const vpy = path.join(root, "venv", "bin", "python")
    const uv = process.env.MAKAICODE_UV && existsSync(process.env.MAKAICODE_UV) ? process.env.MAKAICODE_UV : which("uv")
    const lines: string[] = []
    lines.push(`data_home ${data}`)
    lines.push(`mcp_python_root ${root}`)
    lines.push(`setup ${setup ? "ok" : "missing"} ${setup ?? candidates[0]}`)
    lines.push(`uv ${uv ?? "missing"}`)
    if (existsSync(vpy)) {
      const r = Bun.spawnSync([vpy, "-c", "import sys,platform; print(sys.version.split()[0]); print(platform.machine())"], { stdout: "pipe", stderr: "pipe" })
      const out = new TextDecoder().decode(r.stdout).trim().split(/\n+/)
      lines.push(`venv_python ${r.exitCode === 0 ? "ok" : "broken"} ${out[0] ?? ""} ${out[1] ?? ""}`)
    } else {
      lines.push(`venv_python missing ${vpy}`)
    }
    if (!setup) {
      process.stdout.write(lines.join(EOL) + EOL)
      process.exitCode = 1
      return
    }
    if (!uv) {
      lines.push("error uv não encontrado; instale o componente uv (bootstrap) ou defina MAKAICODE_UV")
      process.stdout.write(lines.join(EOL) + EOL)
      process.exitCode = 1
      return
    }
    lines.push("action preparando runtime CPython 3.10 gerenciado (uv) + venv MCP...")
    process.stdout.write(lines.join(EOL) + EOL)
    const p = Bun.spawn(["bash", setup], {
      env: { ...process.env, MAKAICODE_DATA_DIR: data, MAKAICODE_MCP_PYTHON_ROOT: root, MAKAICODE_UV: uv },
      stdin: "ignore",
      stdout: "inherit",
      stderr: "inherit",
    })
    const code = yield* Effect.promise(() => p.exited)
    if (code !== 0) process.exitCode = code
    else process.stdout.write(`ok mcp-python-runtime pronto${EOL}`)
  }),
)

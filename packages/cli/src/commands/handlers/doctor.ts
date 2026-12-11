import { EOL } from "node:os"
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, statSync } from "node:fs"
import net from "node:net"
import os from "node:os"
import path from "node:path"
import { Effect } from "effect"
import { Commands } from "../commands"
import { Runtime } from "../../framework/runtime"

function dataHome() {
  return process.env.MAKAICODE_DATA_DIR ?? path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "makai")
}
function configHome() {
  return process.env.MAKAICODE_CONFIG_DIR ?? process.env.OPENCODE_CONFIG_DIR ?? path.join(process.env.XDG_CONFIG_HOME ?? path.join(os.homedir(), ".config"), "makai")
}
function has(cmd: string) {
  const r = spawnSync(process.platform === "win32" ? "where" : "which", [cmd], { stdio: "ignore" })
  return r.status === 0
}
function listening(host: string, port: number, ms = 300) {
  return new Promise<boolean>((resolve) => {
    const s = net.createConnection({ host, port })
    const done = (v: boolean) => { try { s.destroy() } catch {}; resolve(v) }
    s.once("connect", () => done(true))
    s.once("error", () => done(false))
    setTimeout(() => done(false), ms).unref()
  })
}
function readJson(file: string) {
  try { return JSON.parse(readFileSync(file, "utf8")) } catch {}
}

export default Runtime.handler(
  Commands.commands.doctor,
  Effect.fn("cli.doctor")(function* () {
    const lines: string[] = []
    const dh = dataHome()
    const ch = configHome()
    lines.push(`data_home ${dh}`)
    lines.push(`config_home ${ch}`)

    const stateFile = path.join(dh, "state", "bootstrap.json")
    const state = readJson(stateFile)
    lines.push(`bootstrap_state ${existsSync(stateFile) ? "ok" : "missing"} ${stateFile}`)
    if (state?.components) {
      for (const [id, c] of Object.entries<any>(state.components)) {
        lines.push(`component ${id} ${c?.ok ? "ok" : "fail"}${c?.detail ? ` ${c.detail}` : ""}`)
      }
    }

    const o2cfg = path.join(dh, "opencode2api", "config.json")
    const o2bin = path.join(dh, "bin", process.platform === "win32" ? "opencode2api.exe" : "opencode2api")
    const o2info = path.join(dh, "opencode2api", "connection.json")
    lines.push(`opencode2api_bin ${existsSync(o2bin) ? "ok" : "missing"} ${o2bin}`)
    lines.push(`opencode2api_cfg ${existsSync(o2cfg) ? "ok" : "missing"} ${o2cfg}`)
    lines.push(`opencode2api_info ${existsSync(o2info) ? "ok" : "missing"} ${o2info}`)
    const cfg = readJson(o2cfg)
    const listen = typeof cfg?.listen === "string" ? cfg.listen : "127.0.0.1:9090"
    const m = listen.match(/^(.*):(\d+)$/)
    const host = m ? (m[1] === "" || m[1] === "0.0.0.0" ? "127.0.0.1" : m[1]) : "127.0.0.1"
    const port = m ? Number(m[2]) : 9090
    const up = yield* Effect.promise(() => listening(host, port))
    lines.push(`opencode2api_port ${up ? "listening" : "down"} ${host}:${port}`)
    const info = readJson(o2info)
    if (info?.webui) {
      const password = info.webui_password_hash && info.webui_password_hash !== cfg?.webui?.password_hash ? "changed" : info.webui_password ? "saved" : "unknown"
      lines.push(`opencode2api_webui ${info.webui} user=${info.webui_user ?? "?"} password=${password}`)
    }
    if (up) {
      const key = Array.isArray(cfg?.server_keys) ? cfg.server_keys[0] : undefined
      const status = yield* Effect.promise(async () => {
        try {
          const res = await fetch(`http://${host}:${port}/v1/models`, {
            headers: key ? { Authorization: `Bearer ${key}` } : {},
            signal: AbortSignal.timeout(2000),
          })
          return res.status
        } catch {
          return 0
        }
      })
      const auth = status === 200 ? "ok" : status === 401 || status === 403 ? "key-mismatch" : `http-${status}`
      lines.push(`opencode2api_auth ${auth}`)
    }

    // Background failures otherwise only surface in the log: summarize them here so a report starts with evidence.
    // MCP Python runtime (CPython 3.10 gerenciado por uv, sem Python do sistema)
    const uv = process.env.MAKAICODE_UV && existsSync(process.env.MAKAICODE_UV)
      ? process.env.MAKAICODE_UV
      : (Bun.which("uv") ?? [path.join(os.homedir(), ".local", "bin", "uv"), path.join(os.homedir(), ".cargo", "bin", "uv"), path.join(os.homedir(), ".pyenv", "bin", "uv")].find((p) => existsSync(p)))
    lines.push(`uv ${uv ? "ok" : "missing"} ${uv ?? "not-found"}`)
    const mcpPyRoot = path.join(dh, "mcps", "mcp-python")
    const setup = [path.join(mcpPyRoot, "bin", "mcp-python-setup.sh"), path.join(process.cwd(), "packages", "cli", "assets", "scripts", "mcp-python-setup.sh")].find((p) => existsSync(p))
    lines.push(`mcp_python_setup ${setup ? "ok" : "missing"} ${setup ?? path.join(mcpPyRoot, "bin", "mcp-python-setup.sh")}`)
    const vpy = path.join(mcpPyRoot, "venv", "bin", "python")
    if (existsSync(vpy)) {
      const r = spawnSync(vpy, ["-c", "import sys; print('.'.join(map(str,sys.version_info[:3])))"], { encoding: "utf8" })
      const ver = (r.stdout || "").trim()
      lines.push(`mcp_python_venv ${r.status === 0 && ver.startsWith("3.10.") ? "ok" : "fail"} ${ver || "unknown"} ${vpy}`)
      const srv = path.join(mcpPyRoot, "venv", "bin", "linux-mcp-server")
      lines.push(`mcp_linux_server ${existsSync(srv) ? "ok" : "missing"} ${srv}`)
    } else {
      lines.push(`mcp_python_venv missing ${vpy}`)
    }

    const logFile = path.join(dh, "log", "opencode.log")
    if (existsSync(logFile)) {
      const errorLines = readFileSync(logFile, "utf8").split(/\r?\n/).filter((line) => line.includes("level=ERROR"))
      const last = errorLines.at(-1)
      const message = last?.match(/message="([^"]+)"|message=(\S+)/)
      const detail = message ? (message[1] ?? message[2]) : undefined
      lines.push(`log_errors ${errorLines.length}${detail ? ` last=${detail.slice(0, 140)}` : ""}`)
    }
    const o2err = path.join(dh, "opencode2api", "opencode2api.err.log")
    if (existsSync(o2err)) {
      const size = statSync(o2err).size
      if (size > 0) lines.push(`opencode2api_err_log ${size}b ${o2err}`)
    }

    for (const cmd of ["ffmpeg", "ffplay", "vlc", "cvlc", "pw-play", "aplay", "paplay"]) {
      lines.push(`audio_${cmd} ${has(cmd) ? "ok" : "missing"}`)
    }

    const catalog = path.join(ch, "mcp-index.json")
    lines.push(`mcp_index ${existsSync(catalog) ? "ok" : "missing"} ${catalog}`)
    const managedMcp = path.join(dh, "mcp", "managed.json")
    lines.push(`mcp_managed ${existsSync(managedMcp) ? "ok" : "missing"} ${managedMcp}`)
    process.stdout.write(lines.join(EOL) + EOL)
  }),
)

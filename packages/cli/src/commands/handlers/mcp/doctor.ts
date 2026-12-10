import { EOL } from "node:os"
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import net from "node:net"
import os from "node:os"
import path from "node:path"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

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
  Commands.commands.mcp.commands.doctor,
  Effect.fn("cli.mcp.doctor")(function* () {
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

    const ba = path.join(dh, "bootstrap-assets")
    let invPath: string | undefined
    try {
      for (const e of require("node:fs").readdirSync(ba, { withFileTypes: true })) {
        if (!e.isDirectory()) continue
        const p = path.join(ba, e.name, "inventory.json")
        if (existsSync(p)) { invPath = p; break }
      }
    } catch {}
    lines.push(`bootstrap_assets ${invPath ? "ok" : "missing"} ${invPath ?? ba}`)
    const catalog = path.join(ch, "mcp-index.json")
    lines.push(`mcp_index ${existsSync(catalog) ? "ok" : "missing"} ${catalog}`)
    const managedMcp = path.join(dh, "mcp", "managed.json")
    lines.push(`mcp_managed ${existsSync(managedMcp) ? "ok" : "missing"} ${managedMcp}`)
    const mj = readJson(managedMcp) as any
    if (mj?.servers) {
      let present = 0, missing = 0
      for (const s of Object.values<any>(mj.servers)) {
        const p = s?._managed?.present
        if (p === true) present++; else if (p === false) missing++
      }
      lines.push(`mcp_managed_summary present=${present} missing=${missing}`)
      for (const [id, s] of Object.entries<any>(mj.servers)) {
        if (s?._managed?.present === false && s?.type === "local") {
          lines.push(`mcp_missing ${id} ${s._managed.bin ?? "unknown"}`)
        }
      }
    }

    const o2cfg = path.join(dh, "opencode2api", "config.json")
    const o2bin = path.join(dh, "bin", process.platform === "win32" ? "opencode2api.exe" : "opencode2api")
    lines.push(`opencode2api_bin ${existsSync(o2bin) ? "ok" : "missing"} ${o2bin}`)
    lines.push(`opencode2api_cfg ${existsSync(o2cfg) ? "ok" : "missing"} ${o2cfg}`)
    const o2info = path.join(dh, "opencode2api", "connection.json")
    lines.push(`opencode2api_info ${existsSync(o2info) ? "ok" : "missing"} ${o2info}`)
    const cfg = readJson(o2cfg)
    const listen = typeof cfg?.listen === "string" ? cfg.listen : "127.0.0.1:9090"
    const m = listen.match(/^(.*):(\d+)$/)
    const host = m ? (m[1] === "" || m[1] === "0.0.0.0" ? "127.0.0.1" : m[1]) : "127.0.0.1"
    const port = m ? Number(m[2]) : 9090
    const up = yield* Effect.promise(() => listening(host, port))
    lines.push(`opencode2api_port ${up ? "listening" : "down"} ${host}:${port}`)

    for (const cmd of ["ffmpeg", "ffplay", "vlc", "cvlc", "pw-play", "aplay", "paplay"]) {
      lines.push(`audio_${cmd} ${has(cmd) ? "ok" : "missing"}`)
    }

    process.stdout.write(lines.join(EOL) + EOL)
  }),
)

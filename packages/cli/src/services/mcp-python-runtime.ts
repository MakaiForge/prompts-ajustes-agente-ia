import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { spawnSync } from "node:child_process"

export type PythonRuntimeState = {
  id: "mcp-python"
  provider: "uv-managed-python" | "bundled-venv"
  required: string
  uv?: string
  python?: string
  pythonVersion?: string
  venvPython?: string
  venvVersion?: string
  setupScript?: string
  linuxMcpServer?: string
  ok: boolean
  detail: string
  checkedAt: string
}

type Manifest = { python?: { required?: string; provider?: string } }

function dataHome() {
  return process.env.MAKAICODE_DATA_DIR ?? path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "makai")
}

function which(name: string) {
  return Bun.which(name) ?? [path.join(os.homedir(), ".local", "bin", name), path.join(os.homedir(), ".cargo", "bin", name), path.join(os.homedir(), ".pyenv", "bin", name)].find((p) => existsSync(p))
}

function readJson(file: string) {
  try { return JSON.parse(readFileSync(file, "utf8")) } catch { return undefined }
}

function writeJsonAtomic(file: string, value: unknown) {
  mkdirSync(path.dirname(file), { recursive: true })
  const tmp = file + ".tmp"
  writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n")
  renameSync(tmp, file)
}

export function pythonRuntimeManifestPath(assetsRoot?: string) {
  if (assetsRoot) {
    const p = path.join(assetsRoot, "mcp", "python-runtime.json")
    if (existsSync(p)) return p
  }
  const local = path.join(process.cwd(), "packages", "cli", "assets", "mcp", "python-runtime.json")
  if (existsSync(local)) return local
  return undefined
}

export function readPythonRuntimeManifest(assetsRoot?: string): Manifest | undefined {
  const p = pythonRuntimeManifestPath(assetsRoot)
  if (!p) return undefined
  return readJson(p) as Manifest | undefined
}

export function pythonRuntimeStateFile() {
  return path.join(dataHome(), "state", "runtimes.json")
}

export function readPythonRuntimeState(): PythonRuntimeState | undefined {
  const all = readJson(pythonRuntimeStateFile()) as { runtimes?: Record<string, PythonRuntimeState> } | undefined
  return all?.runtimes?.["mcp-python"]
}

export function writePythonRuntimeState(state: PythonRuntimeState) {
  const file = pythonRuntimeStateFile()
  const all = (readJson(file) as { runtimes?: Record<string, PythonRuntimeState> } | undefined) ?? { runtimes: {} }
  all.runtimes = { ...(all.runtimes ?? {}), ["mcp-python"]: state }
  writeJsonAtomic(file, all)
}

function versionOf(bin: string) {
  const r = spawnSync(bin, ["-c", "import sys; print('.'.join(map(str,sys.version_info[:3])))"], { encoding: "utf8" })
  if (r.status !== 0) return undefined
  const v = (r.stdout || "").trim()
  return v || undefined
}

export function resolveMcpPythonRuntime(opts?: { assetsRoot?: string; persist?: boolean }): PythonRuntimeState {
  const manifest = readPythonRuntimeManifest(opts?.assetsRoot)
  const required = manifest?.python?.required ?? "3.10"
  const data = dataHome()
  const root = path.join(data, "mcps", "mcp-python")
  const isWin = process.platform === "win32"
  const uv = process.env.MAKAICODE_UV && existsSync(process.env.MAKAICODE_UV) ? process.env.MAKAICODE_UV : which(isWin ? "uv.exe" : "uv")
  const setupName = isWin ? "mcp-python-setup.ps1" : "mcp-python-setup.sh"
  const setupCandidates = [
    opts?.assetsRoot ? path.join(opts.assetsRoot, "scripts", setupName) : undefined,
    path.join(root, "bin", setupName),
  ].filter((p): p is string => !!p)
  const setupScript = setupCandidates.find((p) => existsSync(p))
  const venvPython = path.join(root, "venv", isWin ? "Scripts" : "bin", isWin ? "python.exe" : "python")
  const linuxMcpServer = path.join(root, "venv", isWin ? "Scripts" : "bin", isWin ? "linux-mcp-server.exe" : "linux-mcp-server")
  const venvVersion = existsSync(venvPython) ? versionOf(venvPython) : undefined
  const ok = !!venvVersion && venvVersion.startsWith(required + ".") && (isWin || !!uv) && (isWin || existsSync(linuxMcpServer))
  const detail = !existsSync(venvPython) ? "venv ausente" : !venvVersion?.startsWith(required + ".") ? `versão inválida (${venvVersion ?? "?"})` : (!isWin && !uv) ? "uv ausente" : (!isWin && !existsSync(linuxMcpServer)) ? "linux-mcp-server ausente" : "ok"
  const state: PythonRuntimeState = {
    id: "mcp-python",
    provider: isWin ? "bundled-venv" : "uv-managed-python",
    required,
    uv,
    venvPython: existsSync(venvPython) ? venvPython : undefined,
    venvVersion,
    setupScript,
    linuxMcpServer: existsSync(linuxMcpServer) ? linuxMcpServer : undefined,
    ok,
    detail,
    checkedAt: new Date().toISOString(),
  }
  if (opts?.persist !== false) {
    try { writePythonRuntimeState(state) } catch {}
  }
  return state
}

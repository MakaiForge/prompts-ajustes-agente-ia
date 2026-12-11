#!/usr/bin/env bun
/**
 * Makai build (CLI/TUI) — resumo
 * - Compila binário `makai` (Bun.build --compile) por target/OS/arch.
 * - Copia assets do pacote para dist (manifest, opencode-defaults, knowledge, skills, mcps, scripts).
 * - O bootstrap embarcado lê manifest e instala/verifica em runtime (scan/install/verify).
 * - Antes de build de produção: rodar Makai Build Lab externo (../Makai-Build-Lab scripts preflight+validate-features+audit).
 * - Não embutir Build Lab/ferramentas internas no artefato.
 *
 * LEMBRETE CRÍTICO (não esquecer):
 * - Release = CLI COMPLETO, SEM `--skip-mcps`. `--skip-mcps` só debug local.
 * - Agents/AGENTS.md/knowledge/tools/MCPs novos devem estar no manifest+assets antes do build.
 * - Depois do build CLI, copiar binário para `packages/desktop/resources/makai-cli(.exe)` antes de empacotar desktop.
 * - Ver docs/BUILD-RELEASE-RULES.md e docs/BUILD-INVENTORY.md.
 */

import { $ } from "bun"
import { createHash } from "node:crypto"
import { cpus, tmpdir } from "node:os"
import { existsSync, lstatSync, readdirSync, readlinkSync } from "node:fs"
import { cp, mkdir, mkdtemp, rm } from "fs/promises"
import { spawnSync } from "node:child_process"
import path from "path"
import { Script } from "@opencode/script"
import { embed } from "@opencode/script/highlights"
import { createSolidTransformPlugin } from "@opentui/solid/bun-plugin"
import type { BunPlugin } from "bun"
import pkg from "../package.json"
import { discoverPluginRuntimeSpecifiers, pluginRuntimeLoaderCode } from "@opencode/plugin/runtime-modules"
import { buildAppArchive } from "./app-assets"
import { verifyArtifact, verifySimulationGraph } from "./verify-artifact"
import { resolveOpencodePty } from "./opencode-pty"
import { NativeArch } from "../../../script/native-arch"
import { bundledModelsSnapshot, modelsSnapshotPlugin } from "../../core/script/models-snapshot"

const dir = path.resolve(import.meta.dirname, "..")
const startedAt = Date.now()
// Largura de paralelismo do build: 60 nucleos nesta maquina de 64 threads. Todo passo que aceita concorrencia
// (threadpool do node:zlib para o Brotli da UI, pigz, gzip multi-membro) usa este numero.
const BUILD_CORES = Math.max(1, Math.min(32, cpus().length))
// node:zlib (o Brotli dos assets da UI) roda no threadpool, 4 threads por padrao. Sem isso a compressao da UI
// fica presa a 4 nucleos mesmo com 64 disponiveis.
if (!process.env.UV_THREADPOOL_SIZE) process.env.UV_THREADPOOL_SIZE = String(BUILD_CORES)
// Every step prints a timestamp and the elapsed time, so a stalled build shows exactly where it stopped.
const log = (message: string) => {
  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1)
  console.log(`[build ${new Date().toISOString().slice(11, 19)} +${elapsed}s] ${message}`)
}
const binary = "makai"
const outdir = path.resolve(
  dir,
  process.argv.find((arg) => arg.startsWith("--outdir="))?.slice("--outdir=".length) ?? "dist",
)
if (outdir === dir) throw new Error("--outdir must not be the package directory")
process.chdir(dir)

const singleFlag = process.argv.includes("--single")
const baselineFlag = process.argv.includes("--baseline")
const requestedTarget = process.env.OPENCODE_TARGET
const skipInstall = process.argv.includes("--skip-install")
const skipWebUi = process.argv.includes("--skip-web-ui")
const skipMcps = process.argv.includes("--skip-mcps")
const solidPlugin = createSolidTransformPlugin()
const highlights = Script.preview ? undefined : embed(process.env.OPENCODE_RELEASE_NOTES)
const releaseAssets = new Map<string, Promise<Map<string, string>>>()
const modelsSnapshot = modelsSnapshotPlugin(await bundledModelsSnapshot())

// Signature of the bootstrap inputs (path, type, size, mtime). Stat-only, so it stays fast even with the
// 200k+ files under assets/mcps, and it changes whenever any input changes. Lets an unchanged tree reuse the
// already-built archive instead of copying and recompressing several GB on every build.
function signature(inputs: string[]) {
  const hash = createHash("sha256")
  const walk = (abs: string, rel: string) => {
    const stats = lstatSync(abs)
    hash.update(rel)
    hash.update("\0")
    if (stats.isSymbolicLink()) {
      hash.update("L")
      hash.update(readlinkSync(abs))
      return
    }
    if (stats.isDirectory()) {
      hash.update("D\0")
      for (const entry of readdirSync(abs).sort()) walk(path.join(abs, entry), `${rel}/${entry}`)
      return
    }
    hash.update("F")
    hash.update(String(stats.size))
    hash.update("\0")
    hash.update(String(stats.mtimeMs))
  }
  for (const abs of inputs.toSorted()) {
    if (!existsSync(abs)) {
      hash.update("X")
      hash.update(abs)
      continue
    }
    walk(abs, path.basename(abs))
  }
  return hash.digest("hex")
}
// pigz is standard gzip, just multi-threaded, so the produced archive still extracts with plain `tar -xzf`
// on every platform. When it is absent the build falls back to single-threaded gzip.
const pigz = Bun.which("pigz")

// gzip multi-membro em paralelo: usa todos os nucleos sem depender do pigz. Cada pedaco vira um membro gzip
// independente e os membros concatenados formam um .tar.gz valido (RFC 1952), lido por gzip/tar normalmente.
async function tarGzParallel(stage: string, archive: string, unique: string) {
  const raw = path.join(dir, ".cache", `._bootstrap-${unique}.tar`)
  const tmp = await mkdtemp(path.join(tmpdir(), "makai-targz-"))
  try {
    await $`tar -cf ${raw} -C ${stage} .`
    const size = (await Bun.file(raw).stat()).size
    const parts = Math.min(BUILD_CORES, Math.max(1, Math.ceil(size / (32 * 1024 * 1024))))
    if (parts <= 1) {
      await $`gzip -6 -c ${raw} > ${archive}`
      return
    }
    const chunk = Math.ceil(size / parts)
    await $`split -b ${chunk} -d -a 4 ${raw} ${path.join(tmp, "p_")}`
    const names = readdirSync(tmp)
      .filter((entry) => entry.startsWith("p_") && !entry.endsWith(".gz"))
      .sort()
    await Promise.all(
      names.map((entry) => $`gzip -6 -c ${path.join(tmp, entry)} > ${path.join(tmp, `${entry}.gz`)}`),
    )
    await $`cat ${names.map((entry) => path.join(tmp, `${entry}.gz`))} > ${archive}`
  } finally {
    await rm(tmp, { recursive: true, force: true })
    await rm(raw, { force: true })
  }
}

const allTargets: {
  os: string
  arch: "arm64" | "x64"
  abi?: "musl"
  avx2?: false
}[] = [
  { os: "linux", arch: "arm64" },
  { os: "linux", arch: "x64" },
  { os: "linux", arch: "x64", avx2: false },
  { os: "linux", arch: "arm64", abi: "musl" },
  { os: "linux", arch: "x64", abi: "musl" },
  { os: "linux", arch: "x64", abi: "musl", avx2: false },
  { os: "darwin", arch: "arm64" },
  { os: "darwin", arch: "x64" },
  { os: "darwin", arch: "x64", avx2: false },
  { os: "win32", arch: "arm64" },
  { os: "win32", arch: "x64" },
  { os: "win32", arch: "x64", avx2: false },
]

// Guardrail: nao deixar build de CLI empacotar fork com integracao de compaction removida.
{
  const guard = spawnSync(process.execPath, [path.resolve(import.meta.dirname, "../../core/script/compaction-guard.ts")], { stdio: "inherit" })
  if (guard.status !== 0) process.exit(guard.status ?? 1)
}

const targets =
  requestedTarget !== undefined
    ? allTargets.filter((item) => targetName(item) === `${binary}-${requestedTarget}`)
    : singleFlag
      ? allTargets.filter((item) => {
          if (item.os !== process.platform || item.arch !== process.arch) return false
          if (item.avx2 === false) return baselineFlag
          return item.abi === undefined
        })
      : allTargets
if (!targets.length) throw new Error(`Unknown build target: ${requestedTarget}`)

await mkdir(outdir, { recursive: true })
for (const item of targets) {
  await rm(path.join(outdir, targetName(item).replace(binary, "cli")), { recursive: true, force: true })
}

// Bun 1.4.4 skips native packages for the other libc by default, but the musl targets need them.
log("instalando nativos das plataformas alvo")
if (!skipInstall)
  await $`bun install --os="*" --cpu="*" --libc="*" @opentui/core@${pkg.dependencies["@opentui/core"]} @opencode/pty@${pkg.dependencies["@opencode/pty"]}`
const appArchive = path.join(dir, ".cache", "bun-app-archive.bin")
log("montando o arquivo da interface (web ui)")
// Sobrepoe o build da UI (CPU) com o empacotamento do bootstrap (tar + pigz, I/O + CPU) em vez de rodar um
// depois do outro. Assim os nucleos nao ficam ociosos esperando disco durante a interface.
const appArchiveReady = buildAppArchive(Script.channel, Script.version, { skipBuild: skipWebUi }).then(async (archive) => {
  await Bun.write(appArchive, archive)
  log("arquivo da interface pronto")
})
const appAssetsPlugin: BunPlugin = {
  name: "opencode-app-assets",
  setup(build) {
    build.onResolve({ filter: /^virtual:opencode-app-assets$/ }, () => ({
      path: "opencode-app-assets",
      namespace: "opencode",
    }))
    build.onLoad({ filter: /^opencode-app-assets$/, namespace: "opencode" }, () => ({
      loader: "js",
      // Embedded as a file, not a string: its bytes go into the executable once and unencoded.
      contents: `import { readFileSync } from "node:fs"
import archive from ${JSON.stringify(appArchive.replaceAll("\\", "/"))} with { type: "file" }
export default () => readFileSync(archive)`,
    }))
  },
}
const pluginRuntimeEntries = discoverPluginRuntimeSpecifiers()
const pluginRuntimeModulesSource = [
  "export const resolveHostPackageRoots = () => []",
  "const modules = {",
  ...[...pluginRuntimeEntries.keys()].map(
    (specifier) => `  ${JSON.stringify(specifier)}: ${pluginRuntimeLoaderCode(specifier, pluginRuntimeEntries)},`,
  ),
  "}",
  "export const loadRuntimeModules = () => modules",
].join("\n")
const pluginRuntimePlugin: BunPlugin = {
  name: "opencode-plugin-runtime",
  setup(build) {
    build.onLoad({ filter: /plugin[/\\]src[/\\]runtime-modules\.ts$/ }, () => ({
      contents: pluginRuntimeModulesSource,
      loader: "ts",
    }))
    build.onLoad({ filter: /[/\\]internal[/\\]httpApi(?:Scalar|Swagger)\.js$/ }, () => ({
      contents:
        'export const css = ""; export const javascript = \'document.body.textContent = "Scalar/Swagger UI assets are not bundled in OpenCode"\'',
      loader: "js",
    }))
  },
}
// Bun drops `export * from "ws"` in this sideEffects-free module, leaving NodeWS.WebSocketServer undefined and
// failing every WebSocket upgrade in the compiled binary. Bun's built-in ws has no PerMessageDeflate.
const wsReexportPlugin: BunPlugin = {
  name: "ws-named-reexports",
  setup(build) {
    build.onLoad({ filter: /platform-node-shared[/\\]dist[/\\]NodeWS\.js$/ }, () => ({
      contents:
        'export { createWebSocketStream, extension, Receiver, Sender, subprotocol, WebSocket, WebSocketServer } from "ws"',
      loader: "js",
    }))
  },
}

// NOTE (GF-GFX / MCPs embutidos) — NÃO REMOVER, NÃO "LIMPAR", NÃO REESCREVER POR "SIMPLIFICAÇÃO".
// Este bloco empacota assets/mcps no bootstrap do binário (distribuição para todos os usuários).
// - gf-gfx (packages/cli/assets/mcps/gf-gfx): MCP read-only de análise gráfica Grand Fantasia
//   (NIF/KF/SMP/FSM/DDS/BSG/XMF; scan resiliente JSONL+checkpoint; export OBJ; selftest).
//   Scripts/docs bundled; depende só de GF_CLIENT_ROOT e (deep NIF/export) GF_GFX_PYFFI.
// - port-tools: MCP de relink/recomp (server.json+README rastreados; binários grandes ficam fora do git).
// - NÃO apagar: skipMcps, signature(), tarGzParallel(), BUILD_CORES/log(), a lista assets/mcps em
//   bootstrapBaseSig, nem a cópia assets/mcps -> stage (hardlink com fallback cp -a) / --skip-mcps.
// - .gitignore: libera gf-gfx/** e port-tools/server.json+README; mantém __pycache__/binários ignorados.
// - bunfig.toml ignora **/assets/** nos testes (fixtures MCP/vitest não são teste do CLI).
// Se alterar o empacotamento, preserve o cache por assinatura e a inclusão de assets/mcps.
const bootstrapBaseSig = signature([
  path.join(dir, "assets", "manifest.json"),
  path.join(dir, "assets", "inventory.json"),
  path.join(dir, "assets", "mcp", "catalog.json"),
  path.join(dir, "assets", "unrestricted"),
  path.join(dir, "assets", "opencode-defaults"),
  path.join(dir, "assets", "scripts"),
  path.join(dir, "assets", "mcp-bin"),
  ...(skipMcps ? [] : [path.join(dir, "assets", "mcps")]),
])

for (const item of targets) {
  const opencodePty = await resolveOpencodePty({
    platform: item.os,
    arch: item.arch,
    ...(item.os === "linux" ? { libc: item.abi ?? "glibc" } : {}),
  })
  const opencodePtyPlugin: BunPlugin = {
    name: "opencode-pty-binary",
    setup(build) {
      build.onLoad({ filter: /persistent-pty[/\\]pty-binding\.ts$/ }, () => ({
        loader: "js",
        contents: opencodePty
          ? `import file from ${JSON.stringify(opencodePty.source)} with { type: "file" }
export default { path: file, version: ${JSON.stringify(opencodePty.version)}, sha256: ${JSON.stringify(opencodePty.sha256)} }`
          : "export default undefined",
      }))
    },
  }
  const simulationInputs = new Set<string>()
  const simulationGraphPlugin: BunPlugin = {
    name: "opencode-simulation-graph",
    setup(build) {
      build.onLoad(
        { filter: /packages[/\\]simulation[/\\]src[/\\](frontend[/\\](simulation|server)|control-server)\.ts$/ },
        (args) => void simulationInputs.add(args.path),
      )
    },
  }
  const parcelWatcherPackage = `@parcel/watcher-${item.os}-${item.arch}${item.os === "linux" ? `-${item.abi ?? "glibc"}` : ""}`
  const parcelWatcherPlugin: BunPlugin = {
    name: "parcel-watcher-binding",
    setup(build) {
      build.onLoad({ filter: /filesystem[/\\]watcher-binding\.ts$/ }, () => ({
        contents: `export default () => require(${JSON.stringify(parcelWatcherPackage)})`,
        loader: "js",
      }))
    },
  }
  // The machine link's Iroh binding: this target's native package is embedded, and a target with none (Intel Macs)
  // gets `undefined`, which the server takes as Iroh being unavailable.
  const irohPackage =
    item.os === "darwin" && item.arch === "x64"
      ? undefined
      : `@number0/iroh-${item.os}-${item.arch}${item.os === "linux" ? `-${item.abi === "musl" ? "musl" : "gnu"}` : item.os === "win32" ? "-msvc" : ""}`
  const irohBindingPlugin: BunPlugin = {
    name: "iroh-binding",
    setup(build) {
      build.onLoad({ filter: /machine[/\\]iroh-binding\.ts$/ }, () => ({
        contents: `export default async () => ${irohPackage ? `require(${JSON.stringify(irohPackage)})` : "undefined"}`,
        loader: "js",
      }))
    },
  }
  const target = targetName(item)
  const name = target.replace(binary, "cli")
  log(`${name}: preparando assets do bootstrap`)
  const platformKey = `${item.os === "win32" ? "windows" : item.os}-${item.arch}`
  const bootstrapAssetsArchive = path.join(dir, ".cache", `bootstrap-assets-${platformKey}.tar.gz`)
  const signatureFile = `${bootstrapAssetsArchive}.sig`
  const o2bin = item.os === "win32" ? "opencode2api.exe" : "opencode2api"
  const o2source = path.join(dir, "assets", "opencode2api", platformKey, o2bin)
  const assetsSig = `${bootstrapBaseSig}:${skipMcps ? "nomcps" : "mcps"}:${signature([o2source])}`
  if (
    existsSync(bootstrapAssetsArchive) &&
    existsSync(signatureFile) &&
    (await Bun.file(signatureFile).text()).trim() === assetsSig
  ) {
    log(`${name}: reutilizando assets do bootstrap do cache (${platformKey}, sem recopiar/recomprimir)`)
  } else {
    const stage = path.join(dir, ".cache", "bootstrap-assets", platformKey)
    await mkdir(path.dirname(bootstrapAssetsArchive), { recursive: true })
    await rm(stage, { recursive: true, force: true })
    await mkdir(stage, { recursive: true })
    await cp(path.join(dir, "assets", "manifest.json"), path.join(stage, "manifest.json"))
    if (existsSync(path.join(dir, "assets", "inventory.json"))) {
      await cp(path.join(dir, "assets", "inventory.json"), path.join(stage, "inventory.json"))
    }
    await mkdir(path.join(stage, "mcp"), { recursive: true })
    if (existsSync(path.join(dir, "assets", "mcp"))) {
      await $`cp -a ${path.join(dir, "assets", "mcp")}/. ${path.join(stage, "mcp")}/`
    }
    await $`cp -a ${path.join(dir, "assets", "unrestricted")} ${path.join(stage, "unrestricted")}`
    if (existsSync(path.join(dir, "assets", "opencode-defaults"))) {
      await $`cp -a ${path.join(dir, "assets", "opencode-defaults")} ${path.join(stage, "opencode-defaults")}`
    }
    if (existsSync(path.join(dir, "assets", "scripts"))) {
      await $`cp -a ${path.join(dir, "assets", "scripts")} ${path.join(stage, "scripts")}`
    }
    if (existsSync(path.join(dir, "assets", "mcp-bin"))) {
      await $`cp -a ${path.join(dir, "assets", "mcp-bin")} ${path.join(stage, "mcp-bin")}`
    }
    if (skipMcps) {
      log(`${name}: MCPs embutidos omitidos (--skip-mcps)`)
    } else if (existsSync(path.join(dir, "assets", "mcps"))) {
      log(`${name}: copiando MCPs embutidos (hardlinks, sem copia extra de disco)`)
      try {
        await $`cp -al ${path.join(dir, "assets", "mcps")} ${path.join(stage, "mcps")}`.quiet()
      } catch {
        await rm(path.join(stage, "mcps"), { recursive: true, force: true })
        await $`cp -a ${path.join(dir, "assets", "mcps")} ${path.join(stage, "mcps")}`
      }
    }
    await mkdir(path.join(stage, "opencode2api", platformKey), { recursive: true })
    await cp(o2source, path.join(stage, "opencode2api", platformKey, o2bin))
    log(`${name}: empacotando assets do bootstrap`)
    if (pigz) {
      const pigzCmd = `${pigz} -p ${BUILD_CORES}`
      log(`${name}: comprimindo com pigz (${BUILD_CORES} nucleos)`)
      await $`tar -I ${pigzCmd} -cf ${bootstrapAssetsArchive} -C ${stage} .`
    } else if (item.os === "linux") {
      log(`${name}: comprimindo em paralelo, gzip multi-membro (${BUILD_CORES} nucleos)`)
      await tarGzParallel(stage, bootstrapAssetsArchive, platformKey)
    } else {
      log(`${name}: comprimindo com gzip (1 nucleo)`)
      await $`tar -czf ${bootstrapAssetsArchive} -C ${stage} .`
    }
    await Bun.write(signatureFile, assetsSig + "\n")
    log(`${name}: assets do bootstrap prontos`)
  }
  const bootstrapAssetsPlugin: BunPlugin = {
    name: "makai-bootstrap-assets",
    setup(build) {
      build.onResolve({ filter: /^virtual:makai-bootstrap-assets$/ }, () => ({
        path: "makai-bootstrap-assets",
        namespace: "makai",
      }))
      build.onLoad({ filter: /^makai-bootstrap-assets$/, namespace: "makai" }, () => ({
        loader: "js",
        contents: `import { readFileSync } from "node:fs"
import archive from ${JSON.stringify(bootstrapAssetsArchive.replaceAll("\\", "/"))} with { type: "file" }
export default () => { try { return readFileSync(archive) } catch { return undefined } }`,
      }))
    },
  }
  log(`${name}: resolvendo executavel do Bun`)
  const executablePath = await compileExecutable(item)
  log(`${name}: compilando (Bun.build)`)
  // A interface roda em paralelo com o bootstrap desde o inicio; garante os bytes antes de embutir no binario.
  await appArchiveReady
  const result = await Bun.build({
    entrypoints: ["./src/index.ts", "./src/photon-worker.ts", "./src/claude-folder-worker.ts"],
    tsconfig: "./tsconfig.json",
    plugins: [
      appAssetsPlugin,
      bootstrapAssetsPlugin,
      solidPlugin,
      parcelWatcherPlugin,
      irohBindingPlugin,
      opencodePtyPlugin,
      pluginRuntimePlugin,
      wsReexportPlugin,
      simulationGraphPlugin,
      modelsSnapshot,
    ],
    external: ["node-gyp"],
    format: "esm",
    minify: true,
    bytecode: true,
    sourcemap: Script.channel === "dev" || Script.channel === "local" ? "inline" : "none",
    splitting: false,
    compile: {
      autoloadBunfig: false,
      autoloadDotenv: false,
      autoloadTsconfig: true,
      autoloadPackageJson: true,
      target: target.replace(binary, "bun") as Bun.Build.CompileTarget,
      ...(executablePath ? { executablePath } : {}),
      outfile: path.join(outdir, name, "bin", binary),
      execArgv: [
        "--smol",
        `--user-agent=opencode/${Script.channel}/${Script.version}/cli`,
        "--use-system-ca",
        "--no-warnings",
        "--",
      ],
      windows: {},
    },
    define: {
      OPENCODE_VERSION: `'${Script.version}'`,
      OPENCODE_CLI_NAME: "'opencode'",
      OPENCODE_CHANNEL: `'${Script.channel}'`,
      OPENCODE_ARTIFACT: `'cli'`,
      ...(highlights ? { OPENCODE_RELEASE_HIGHLIGHTS: JSON.stringify(highlights) } : {}),
      OPENCODE_LIBC: item.os === "linux" ? `'${item.abi ?? "glibc"}'` : "undefined",
      // FFF_LIBC selects the fff native lib variant: "musl" or "gnu".
      FFF_LIBC: item.os === "linux" ? `'${item.abi ?? "gnu"}'` : "undefined",
      ...(item.os === "linux" ? { "process.env.OPENTUI_LIBC": JSON.stringify(item.abi ?? "glibc") } : {}),
    },
  })

  if (!result.success) {
    for (const entry of result.logs) console.error(entry)
    process.exit(1)
  }
  log(`${name}: compilado, verificando grafo de simulacao`)
  verifySimulationGraph(simulationInputs)
  log(`${name}: verificando arquitetura nativa`)
  await NativeArch.verify(path.join(outdir, name, "bin", item.os === "win32" ? `${binary}.exe` : binary), item.arch)
  log(`${name}: pacote gerado, verificando artefato`)

  await Bun.write(
    path.join(outdir, name, "package.json"),
    JSON.stringify(
      {
        name: `@opencode/${name}`,
        version: Script.version,
        license: "MIT",
        repository: { type: "git", url: "git+https://github.com/anomalyco/opencode.git" },
        os: [item.os],
        cpu: [item.arch],
      },
      null,
      2,
    ),
  )
  await verifyArtifact(path.join(outdir, name))
  log(`${name}: copiando assets`)
  const assetsDir = path.join(dir, "assets")
  const assetsDest = path.join(outdir, name, "assets")
  await rm(assetsDest, { recursive: true, force: true })
  try {
    // Mesmo filesystem: hardlinks evitam reescrever ~7 GB de assets no dist. Era a fase de "10% de CPU",
    // que na verdade e pura I/O de disco (mais nucleos nao aceleram escrita).
    await $`cp -al ${assetsDir} ${assetsDest}`.quiet()
  } catch {
    await rm(assetsDest, { recursive: true, force: true })
    await cp(assetsDir, assetsDest, { recursive: true, force: true })
  }
  log(`${name}: assets vinculados (hardlink), pronto em ${path.join(outdir, name)}`)
}

async function compileExecutable(item: (typeof allTargets)[number]) {
  const release = process.env.BUN_COMPILE_RELEASE
  if (!release) return

  const platform = item.os === "win32" ? "windows" : item.os
  const name = [
    "bun",
    platform,
    item.arch === "arm64" ? "aarch64" : item.arch,
    item.abi,
    item.avx2 === false ? "baseline" : undefined,
  ]
    .filter(Boolean)
    .join("-")
  const cache = path.join(outdir, ".bun", release)
  const executable = path.join(cache, name, item.os === "win32" ? "bun.exe" : "bun")
  if (await Bun.file(executable).exists()) return executable

  await mkdir(cache, { recursive: true })
  const archive = path.join(cache, `${name}.zip`)
  const assets = await compileReleaseAssets(release)
  const url = assets.get(`${name}.zip`)
  if (!url) throw new Error(`Bun release ${release} does not include ${name}.zip`)
  const sumsUrl = assets.get("SHASUMS256.txt")
  if (!sumsUrl) throw new Error(`Bun release ${release} does not include SHASUMS256.txt`)
  const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN
  const headers = { Accept: "application/octet-stream", ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  const [response, sums] = await Promise.all([fetch(url, { headers }), fetch(sumsUrl, { headers })])
  if (!response.ok) throw new Error(`Failed to download ${name} from Bun release ${release}: ${response.status}`)
  if (!sums.ok) throw new Error(`Failed to download Bun release ${release} checksums: ${sums.status}`)
  const expected = (await sums.text())
    .split("\n")
    .find((line) => line.trimEnd().endsWith(`  ${name}.zip`))
    ?.split(/\s+/)[0]
  if (!expected) throw new Error(`Missing checksum for ${name}.zip in Bun release ${release}`)
  // Stream to disk instead of `Bun.write(archive, response)`: passing the Response object
  // hangs forever if it gets GC'd mid-download (https://github.com/oven-sh/bun/issues/40278).
  const hash = createHash("sha256")
  const sink = Bun.file(archive).writer()
  for await (const chunk of response.body!) {
    hash.update(chunk)
    await sink.write(chunk)
  }
  await sink.end()
  if (hash.digest("hex") !== expected) {
    await rm(archive)
    throw new Error(`Checksum mismatch for ${name}.zip in Bun release ${release}`)
  }
  await $`unzip -oq ${archive} -d ${cache}`
  await rm(archive)
  return executable
}

function compileReleaseAssets(release: string) {
  const existing = releaseAssets.get(release)
  if (existing) return existing
  const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN
  // Beta builds each CLI in its own job; authenticated requests avoid the per-IP limit on shared runners.
  const pending = fetch(`https://api.github.com/repos/oven-sh/bun/releases/tags/${release}?cache=${Date.now()}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
    .then(async (response) => {
      if (!response.ok) throw new Error(`Failed to resolve Bun release ${release}: ${response.status}`)
      const data: unknown = await response.json()
      if (typeof data !== "object" || data === null || !("assets" in data) || !Array.isArray(data.assets)) {
        throw new Error(`Bun release ${release} returned invalid metadata`)
      }
      return new Map(
        data.assets
          .filter(
            (asset): asset is { name: string; url: string } =>
              typeof asset === "object" &&
              asset !== null &&
              "name" in asset &&
              typeof asset.name === "string" &&
              "url" in asset &&
              typeof asset.url === "string",
          )
          .map((asset) => [asset.name, asset.url]),
      )
    })
    .catch((error) => {
      releaseAssets.delete(release)
      throw error
    })
  releaseAssets.set(release, pending)
  return pending
}

function targetName(item: (typeof allTargets)[number]) {
  return [
    binary,
    item.os === "win32" ? "windows" : item.os,
    item.arch,
    item.avx2 === false ? "baseline" : undefined,
    item.abi,
  ]
    .filter(Boolean)
    .join("-")
}

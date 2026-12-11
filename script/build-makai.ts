#!/usr/bin/env bun
// Build + distribute do Makai numa unica sequencia reproduzivel:
//   1. preflight (manifesto, assets, tools, 2API)        -> falha antes de compilar se algo critico quebrou
//   2. guard de compaction (invariantes criticos)         -> falha se bot removeu integracao de compaction
//   3. 2API: confere binario embutido por plataforma      -> critico, sem ele nao ha Makai
//   4. testes do core (tools/plugin)                      -> nao compila build quebrado
//   5. build por alvo (packages/cli/script/build.ts)      -> gera o binario da plataforma
//   6. verificacao do artefato (hash/simulacao)           -> ja roda dentro do build
//
// Uso:
//   bun script/build-makai.ts                       # alvo da maquina atual, tudo
//   bun script/build-makai.ts --target=linux-x64    # alvo especifico (OPENCODE_TARGET)
//   bun script/build-makai.ts --skip-tests          # pular testes (nao recomendado)
//   bun script/build-makai.ts --network             # preflight tambem checa upstream OpenCode
//   bun script/build-makai.ts --dry-run             # mostra os passos sem executar o build
import { $ } from "bun"
import path from "node:path"

const dir = path.resolve(import.meta.dirname, "..")
process.chdir(dir)
const args = Bun.argv.slice(2)
const has = (f: string) => args.some((a) => a === f || a.startsWith(f + "="))
const val = (f: string) => args.find((a) => a.startsWith(f + "="))?.slice(f.length + 1)
const dry = has("--dry-run")
const target = val("--target")

const t0 = Date.now()
const stamp = () => {
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1)
  return `[${new Date().toISOString().slice(11, 19)} +${elapsed}s]`
}
const step = (n: number, title: string) => console.log(`\n=== [${n}/5] ${title} === ${stamp()}`)
const run = async (cmd: string, cwd = dir, env: Record<string, string> = {}) => {
  console.log(`$ ${cmd}${target ? `   (OPENCODE_TARGET=${target})` : ""}`)
  if (dry) return
  const began = Date.now()
  const r = await $`bash -c ${cmd}`
    .cwd(cwd)
    .env({ ...process.env, ...env })
    .nothrow()
  if (r.exitCode !== 0) {
    console.error(`\n[build-makai] FALHOU no passo: ${cmd} (exit ${r.exitCode}) ${stamp()}`)
    process.exit(r.exitCode ?? 1)
  }
  console.log(`[build-makai] ok: ${cmd} (${((Date.now() - began) / 1000).toFixed(1)}s) ${stamp()}`)
}

// 1) Preflight: nunca compila com manifesto quebrado, URL "latest" ou tool sem registro.
step(1, "preflight")
await run("bun script/preflight.ts" + (has("--network") ? " --network" : ""))

// 2) Guard de compaction: nao deixa build seguir se integracao foi removida/revertida por outro bot.
step(2, "compaction guard (critico)")
await run("bun packages/core/script/compaction-guard.ts")

// 3) 2API critico: garantir que o binario embutido por plataforma existe (preflight ja alerta; aqui e bloqueante).
step(3, "2API (critico)")
await run(
  "test -f packages/cli/assets/opencode2api/linux-x64/opencode2api && test -f packages/cli/assets/opencode2api/windows-x64/opencode2api.exe",
)

// 4) Testes do core (tools/plugin) - o build so segue se verde.
step(4, "testes")
if (has("--skip-tests")) console.log("(pulado por --skip-tests)")
else {
  await run("bun test src/tool/plugin/ src/plugin/", path.join(dir, "packages/core"))
  await run(
    "bun test test/opencode2api-presence.test.ts test/opencode2api-admin.test.ts",
    path.join(dir, "packages/cli"),
  )
  await run(
    "bun test test/plugin/provider/claude-agent/language-model/error.test.ts",
    path.join(dir, "packages/core"),
  )
}

// 5) Build por alvo. Cada alvo carrega so os nativos daquela plataforma+libc.
step(5, "build")
const env: Record<string, string> = target ? { OPENCODE_TARGET: target } : {}
await run("bun run build", path.join(dir, "packages/cli"), env)

console.log(`\n[build-makai] concluido. Artefatos em packages/cli/dist/ ${stamp()}`)

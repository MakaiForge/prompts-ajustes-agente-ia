#!/usr/bin/env bun
// Uma build nova do Makai, de ponta a ponta, de forma reproduzivel:
//   preflight -> 2API -> testes -> build -> verifica artefato
//
//   bun run distribute                 # alvo do host atual
//   bun run distribute -- --target=linux-x64   (ou windows-x64, darwin-arm64, ...)
//   bun run distribute -- --network    # preflight tambem checa upstream OpenCode
//   bun run distribute -- --skip-tests # build rapido sem a suite
//
// Falha cedo: se qualquer etapa falhar, nada e distribuido. O 2API e critico (sem ele nao ha Makai).
import { $ } from "bun"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
process.chdir(root)

const args = process.argv.slice(2)
const target = args.find((a) => a.startsWith("--target="))?.slice("--target=".length)
const network = args.includes("--network")
const skipTests = args.includes("--skip-tests")

const step = (n: number, title: string) => console.log(`\n=== [${n}] ${title} ===`)
const fail = (title: string, detail?: string): never => {
  console.error(`\nFALHOU: ${title}${detail ? "\n" + detail : ""}`)
  process.exit(1)
}

// 1) Preflight: manifesto valido, ffmpeg pinado (sem "latest"), assets presentes, tools registradas, 2API por plataforma.
step(1, "Preflight")
const pre = await $`bun script/preflight.ts ${network ? "--network" : ""}`.nothrow()
if (pre.exitCode !== 0) fail("Preflight", pre.stderr.toString() || pre.stdout.toString())

// 2) 2API: sincroniza a lista de modelos na config (idempotente; so escreve se o servico respondeu).
step(2, "Sincronizar opencode2api")
const sync = await $`bun script/sync-opencode2api-models.ts`.nothrow()
if (sync.exitCode !== 0) {
  // Nao aborta o build se o servico estiver offline; avisa (o binario 2API ja vem embutido).
  console.warn("aviso: sync do 2API falhou (servico offline?). Seguindo; o binario continua embutido.\n" + sync.stderr.toString())
} else {
  console.log(sync.stdout.toString().trim() || "ok")
}

// 3) Testes: tools nativas + plugin do core (a suite que cobre o que empacotamos).
if (!skipTests) {
  step(3, "Testes (core: tool/plugin + plugin)")
  const t = await $`bun test src/tool/plugin/ src/plugin/`.cwd(path.join(root, "packages/core")).nothrow()
  console.log(t.stdout.toString())
  if (t.exitCode !== 0) fail("Testes do core", t.stderr.toString())
} else {
  step(3, "Testes (pulados)")
}

// 4) Build do binario (embute assets: tools, skills, knowledge, 2API, MCPs).
step(4, `Build${target ? " (" + target + ")" : ""}`)
const build = await $`bun run script/build.ts`.cwd(path.join(root, "packages/cli")).env({
  ...process.env,
  ...(target ? { OPENCODE_TARGET: target } : {}),
}).nothrow()
console.log(build.stdout.toString().slice(-4000))
if (build.exitCode !== 0) fail("Build", build.stderr.toString())

// 5) Resumo: onde estao os artefatos (o build ja verifica assinatura/hash do artefato).
step(5, "Pronto")
const outdir = path.join(root, "packages/cli/dist")
const listed = await $`ls -la ${outdir}`.nothrow()
console.log(listed.stdout.toString() || "(sem dist)")
console.log("\nDistribuicao: publique os artefatos de dist/ (por plataforma) no nosso canal de release.")
console.log("Atualizacao do usuario: baixar e reinstalar a nova build (o updater nao puxa do OpenCode upstream).")

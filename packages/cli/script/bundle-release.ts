#!/usr/bin/env bun
// release bundle helper
import { createHash } from "node:crypto"
import { existsSync } from "node:fs"
import { cp, mkdir, rm, writeFile } from "node:fs/promises"
import path from "node:path"

const dir = path.resolve(import.meta.dirname, "..")
const dist = path.join(dir, "dist")
const target = process.env.MAKAICODE_BUNDLE_TARGET ?? process.argv.find(a => a.startsWith("--target="))?.slice("--target=".length)
if (!target) {
  console.error("usage: bun script/bundle-release.ts --target=linux-x64|windows-x64")
  process.exit(1)
}
const name = `cli-${target}`
const src = path.join(dist, name)
if (!existsSync(src)) {
  console.error(`missing ${src}; build first`)
  process.exit(1)
}

const out = path.join(dist, `${name}-bundle`)
await rm(out, { recursive: true, force: true })
await mkdir(out, { recursive: true })
await cp(src, out, { recursive: true })

// include component manifest/inventory for offline install
const assets = path.join(dir, "assets")
await mkdir(path.join(out, "release"), { recursive: true })
for (const f of ["manifest.json", "inventory.json", "mcp/catalog.json"]) {
  const p = path.join(assets, f)
  if (existsSync(p)) await cp(p, path.join(out, "release", path.basename(f)))
}

// checksums
const checksums: string[] = []
async function hashFile(p: string, rel: string) {
  const buf = await Bun.file(p).arrayBuffer()
  const h = createHash("sha256").update(new Uint8Array(buf)).digest("hex")
  checksums.push(`${h}  ${rel}`)
}
const bin = path.join(out, "bin", target.startsWith("windows") ? "makai.exe" : "makai")
if (existsSync(bin)) await hashFile(bin, path.relative(out, bin))
await writeFile(path.join(out, "release", "SHA256SUMS"), checksums.join("\n") + "\n")

const meta = {
  name: "makai",
  target,
  builtAt: new Date().toISOString(),
  files: checksums.length,
}
await writeFile(path.join(out, "release", "bundle.json"), JSON.stringify(meta, null, 2) + "\n")
console.log(`bundle: ${out}`)
console.log(`checksums: ${path.join(out, "release", "SHA256SUMS")}`)

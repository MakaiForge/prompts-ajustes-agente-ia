import { expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { payloadKey } from "./bootstrap"

function fixture(manifest: string, inventory: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "payload-key-"))
  fs.writeFileSync(path.join(dir, "manifest.json"), manifest)
  fs.writeFileSync(path.join(dir, "inventory.json"), inventory)
  return dir
}

test("payloadKey ignora o nome do diretorio (dev e dist batem)", () => {
  const a = fixture('{"version":7}', '{"version":1}')
  const b = fixture('{"version":7}', '{"version":1}')
  expect(path.basename(a)).not.toBe(path.basename(b))
  expect(payloadKey(a, 7)).toBe(payloadKey(b, 7))
})

test("payloadKey muda quando o payload muda", () => {
  const dir = fixture('{"version":7}', '{"version":1}')
  const before = payloadKey(dir, 7)
  fs.writeFileSync(path.join(dir, "inventory.json"), '{"version":2}')
  expect(payloadKey(dir, 7)).not.toBe(before)
})

test("payloadKey muda quando a versao muda", () => {
  const dir = fixture('{"version":7}', '{"version":1}')
  expect(payloadKey(dir, 7)).not.toBe(payloadKey(dir, 8))
})

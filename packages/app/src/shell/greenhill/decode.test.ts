import { describe, expect, test } from "bun:test"
import { enigma, kosinski, nemesis } from "./decode"

const bytes = (...values: number[]) => Uint8Array.from(values)

// Every decoder is validated end to end against the real Sonic 1 data in validate.ts (matching
// sha256 for GHZ1/GHZ2 nemesis, GHZ enigma and GHZ kosinski). These tests cover the bit-level
// edge cases: exact output size, the end markers, and stopping on truncated input.

describe("nemesis", () => {
  test("writes one full tile as packed 4-bit pixels", () => {
    // Header 1 tile, no XOR; an empty code table (0xff); the inline marker (0x3f, length 6)
    // then a 3-bit run and a 4-bit pixel color. 8x8 pixels at 4 bits each = 32 bytes.
    const out = nemesis(bytes(0x00, 0x01, 0xff, 0xfe, 0x00))
    expect(out.length).toBe(32)
    expect(out.every((pixel) => pixel === 0)).toBe(true)
  })

  test("stops instead of looping forever on a truncated stream", () => {
    // Only the header, no code table: without the padding guard this never terminates.
    expect(nemesis(bytes(0x00, 0x01))).toBeInstanceOf(Uint8Array)
  })
})

describe("kosinski", () => {
  test("copies literal bytes until the end marker", () => {
    // Description word %0000000000010111 read least-significant bit first: literal, literal,
    // literal, then a match whose length byte is zero and whose next byte (0x00) ends the stream.
    expect(Array.from(kosinski(bytes(0x17, 0x00, 0x12, 0x34, 0x56, 0x00, 0x00, 0x00)))).toEqual([0x12, 0x34, 0x56])
  })
})

describe("enigma", () => {
  test("copies incremental tiles and stops at the end marker", () => {
    // Six header bytes (inline bits 0, no flags, incremental 0, literal 0), then entry %0000000
    // (copy one tile, 0) and entry %1111111 (type 7, count 0xf) which is the end marker.
    expect(Array.from(enigma(bytes(0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x03, 0xf8)))).toEqual([0])
  })

  test("a truncated stream of zero padding ends instead of looping forever", () => {
    // Header only: after it the reader serves zeros forever, which would be endless copy entries.
    expect(enigma(bytes(0x00, 0x00, 0x00, 0x00, 0x00))).toEqual(new Uint16Array())
  })
})

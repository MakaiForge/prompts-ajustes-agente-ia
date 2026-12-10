/**
 * Decompressors used by Sonic 1, ported from the 68000 routines in
 * \`_inc/Decompression.asm\` of the sonicretro/s1disasm project. The ports keep the
 * original bit-level behavior so data extracted from the game decodes exactly as
 * it does on the Mega Drive: Kosinski reads description words least-significant
 * bit first, Enigma and Nemesis most-significant bit first.
 */

/** Continuous most-significant-bit-first bit reader (Enigma and Nemesis). */
class MsbReader {
  private buffer = 0
  private bits = 0
  private pos = 0
  private padded = false

  constructor(private readonly data: Uint8Array) {}

  /** True once the reader has gone past the end and is serving zero padding. */
  get padding() {
    return this.padded
  }

  private fill(minimum: number) {
    while (this.bits < minimum) {
      // The 68000 reads whatever follows the compressed art in ROM. Treat the end of the file as
      // zero padding so the final, partially written tile still decodes.
      const next = this.pos < this.data.length ? this.data[this.pos++]! : ((this.padded = true), 0)
      this.buffer = ((this.buffer << 8) | next) & 0xffffff
      this.bits += 8
    }
  }

  peek(count: number) {
    this.fill(count)
    return (this.buffer >> (this.bits - count)) & ((1 << count) - 1)
  }

  consume(count: number) {
    if (count > this.bits) throw new Error("consumed past buffered bits")
    this.bits -= count
  }

  bit() {
    const value = this.peek(1)
    this.consume(1)
    return value
  }

  bitsValue(count: number) {
    const value = this.peek(count)
    this.consume(count)
    return value
  }

  byte() {
    return this.bitsValue(8)
  }

  word() {
    return this.bitsValue(16)
  }
}

/**
 * Word-based least-significant-bit-first bit reader (Kosinski). The descriptor
 * word is stored little-endian and its bits are consumed from the least
 * significant one, and the next word is fetched as soon as the sixteenth bit is
 * consumed - before the data bytes of the current operation - exactly like the
 * 68000 routine (`move.w` swaps the bytes pushed on the stack, and the `dbf`
 * refills `d5` eagerly). Validated against mdcomp: GHZ.kos decodes to sha256
 * 3bd8570f... (41984 bytes).
 */
class LsbReader {
  private buffer: number
  private bits = 16
  private pos = 0

  constructor(private readonly data: Uint8Array) {
    this.buffer = this.word()
  }

  byte() {
    if (this.pos >= this.data.length) throw new Error("unexpected end of compressed data")
    return this.data[this.pos++]!
  }

  word() {
    return this.byte() | (this.byte() << 8)
  }

  bit() {
    const value = this.buffer & 1
    this.buffer >>= 1
    this.bits--
    if (this.bits === 0) {
      this.buffer = this.word()
      this.bits = 16
    }
    return value
  }
}

/**
 * Nemesis art compression (\`NemDec\`), producing 8x8 tiles of 4-bit pixels packed
 * two per byte (32 bytes per tile), rows top to bottom. \`tiles\` overrides the header count.
 */
export function nemesis(data: Uint8Array, tiles?: number): Uint8Array {
  const input = new MsbReader(data)
  const header = input.word()
  const xor = (header & 0x8000) !== 0
  const count = tiles ?? header & 0x7fff

  // The code map stores, per code, the nibble to write and how many times.
  const codes = new Map<number, { nibble: number; count: number }>()
  let paletteNibble = 0
  for (let next = input.byte(); next !== 0xff; next = input.byte()) {
    // A truncated stream ends in zero padding; the table terminator (0xff) will never come.
    if (input.padding) break
    if ((next & 0x80) !== 0) {
      paletteNibble = next & 0xf
      next = input.byte()
    }
    const count = ((next & 0x70) >> 4) + 1
    const length = next & 0xf
    const code = input.byte()
    codes.set((code << 8) | length, { nibble: paletteNibble, count })
  }

  // Nibble stream: each run writes 4-bit pixels, packed high nibble first.
  const packed = new Uint8Array(count * 32)
  let packedBits = 0
  const halfWritten = () => packedBits & 4
  const writeNibble = (nibble: number) => {
    const index = packedBits >> 3
    if (halfWritten()) {
      packed[index] = (packed[index]! & 0xf0) | (nibble & 0xf)
    } else {
      packed[index] = (packed[index]! & 0x0f) | ((nibble & 0xf) << 4)
    }
    packedBits += 4
  }
  const writeRun = (nibble: number, run: number) => {
    if (run & 1) writeNibble(nibble)
    for (let pair = 0; pair < run >> 1; pair++) {
      writeNibble(nibble)
      writeNibble(nibble)
    }
  }

  const totalNibbles = count * 64
  let writtenNibbles = 0
  let code = 0
  let length = 0
  while (writtenNibbles < totalNibbles) {
    if (code === 0x3f && length === 6) {
      const run = input.bitsValue(3) + 1
      writeRun(input.bitsValue(4), run)
      writtenNibbles += run
      code = 0
      length = 0
      continue
    }
    code = ((code << 1) | input.bit()) & 0xff
    length++
    // Longest code is 8 bits; past it in zero padding nothing will ever match, so stop.
    if (input.padding && length > 8) break
    const entry = codes.get((code << 8) | length)
    if (!entry) continue
    writeRun(entry.nibble, entry.count)
    writtenNibbles += entry.count
    code = 0
    length = 0
  }

  if (!xor) return packed
  // XOR mode accumulates 4-byte lines across the whole stream, tile after tile, in the same
  // little-endian order the Mega Drive writes them.
  const out = packed.slice()
  let accumulator = 0
  for (let offset = 0; offset < out.length; offset += 4) {
    const line = out[offset]! | (out[offset + 1]! << 8) | (out[offset + 2]! << 16) | (out[offset + 3]! << 24)
    accumulator ^= line
    out[offset] = accumulator & 0xff
    out[offset + 1] = (accumulator >>> 8) & 0xff
    out[offset + 2] = (accumulator >>> 16) & 0xff
    out[offset + 3] = (accumulator >>> 24) & 0xff
  }
  return out
}

const ENIGMA_MASKS = [
  0, 1, 3, 7, 0xf, 0x1f, 0x3f, 0x7f, 0xff, 0x1ff, 0x3ff, 0x7ff, 0xfff, 0x1fff, 0x3fff, 0x7fff, 0xffff,
]

/**
 * Enigma 16x16 block mappings (\`EniDec\`), as in \`map16/GHZ.eni\`. Returns one
 * word per 16x16 block: four 8x8 tile references with the Mega Drive tile flags.
 */
export function enigma(data: Uint8Array, startTile = 0): Uint16Array {
  const input = new MsbReader(data)
  const inlineBits = input.byte()
  const flags = (input.byte() << 3) & 0xff
  let incremental = input.word() + startTile
  const literal = input.word() + startTile
  const out: number[] = []

  const fetchInline = () => {
    let value = startTile
    let mask = flags
    for (const tileFlag of [0x8000, 0x4000, 0x2000, 0x1000, 0x800]) {
      const enabled = (mask & 0x80) !== 0
      mask = (mask << 1) & 0xff
      if (enabled && input.bit()) value |= tileFlag
    }
    return value | (input.bitsValue(inlineBits) & ENIGMA_MASKS[inlineBits]!)
  }

  for (;;) {
    const entry = input.peek(7)
    // A truncated stream ends in zero padding, which reads as an endless run of "copy one tile"
    // entries. Stop instead of looping forever; real files end with the explicit end marker.
    if (input.padding && entry === 0) return Uint16Array.from(out)
    let type: number
    let count: number
    if (entry & 0x40) {
      type = entry >> 4
      count = entry & 0x0f
      input.consume(7)
    } else {
      type = entry >> 4
      count = (entry >> 1) & 0x0f
      input.consume(6)
    }
    if (type <= 1) {
      for (let index = 0; index <= count; index++) out.push(incremental++)
    } else if (type <= 3) {
      for (let index = 0; index <= count; index++) out.push(literal)
    } else if (type === 4) {
      const value = fetchInline()
      for (let index = 0; index <= count; index++) out.push(value)
    } else if (type === 5) {
      let value = fetchInline()
      for (let index = 0; index <= count; index++) out.push(value++)
    } else if (type === 6) {
      let value = fetchInline()
      for (let index = 0; index <= count; index++) out.push(value--)
    } else {
      if (count === 0x0f) return Uint16Array.from(out)
      for (let index = 0; index <= count; index++) out.push(fetchInline())
    }
  }
}

/**
 * Kosinski compression (\`KosDec\`), used for the 256x256 chunk mappings
 * (\`map256/GHZ.kos\`).
 */
export function kosinski(data: Uint8Array): Uint8Array {
  const input = new LsbReader(data)
  const out: number[] = []

  const copy = (source: number, count: number) => {
    for (let index = 0; index < count; index++) {
      const value = out[source + index]
      if (value === undefined) throw new Error("Kosinski copy before start of output")
      out.push(value)
    }
  }

  for (;;) {
    if (input.bit()) {
      out.push(input.byte())
      continue
    }
    if (input.bit()) {
      const first = input.byte()
      const second = input.byte()
      // The low three bits of the second byte are the run length, not part of the distance.
      const offset = ((second & 0xf8) << 5) | first
      let count = second & 7
      if (count === 0) {
        const third = input.byte()
        if (third === 0) return Uint8Array.from(out)
        if (third === 1) continue
        count = third + 1
      } else {
        count += 2
      }
      copy(out.length - 0x2000 + offset, count)
      continue
    }
    const count = ((input.bit() << 1) | input.bit()) + 2
    const offset = input.byte()
    copy(out.length - 0x100 + offset, count)
  }
}

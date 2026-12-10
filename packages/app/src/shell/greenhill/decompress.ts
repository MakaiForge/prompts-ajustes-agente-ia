/**
 * Ports of the Mega Drive decompressors used by Sonic 1, rewritten from the
 * original 68000 routines in the s1disasm project (Enigma, Kosinski and
 * Nemesis). The formats are the ones the game's own data uses, so the level
 * art and layouts decode exactly like the console does.
 */

type Cursor = { pos: number }

function readByte(data: Uint8Array, cursor: Cursor) {
  const value = data[cursor.pos]

  if (value === undefined) throw new Error("compressed data ended unexpectedly")

  cursor.pos += 1

  return value
}

function readWord(data: Uint8Array, cursor: Cursor) {
  return (readByte(data, cursor) << 8) | readByte(data, cursor)
}

/** Enigma, used for the 16x16 block mappings (map16/*.eni). */
export function enigmaDecompress(data: Uint8Array): Uint16Array {
  const cursor: Cursor = { pos: 0 }
  const inlineBits = readByte(data, cursor)
  const flags = readByte(data, cursor)
  let incremental = readWord(data, cursor)
  const literal = readWord(data, cursor)
  let bitWord = readWord(data, cursor)
  let bitsLeft = 16
  const out: number[] = []

  const fetchByte = (count: number) => {
    bitsLeft -= count

    if (bitsLeft < 9) {
      bitsLeft += 8
      bitWord = ((bitWord << 8) | readByte(data, cursor)) & 0xffff
    }
  }

  const bit = () => {
    fetchByte(1)
    const set = (bitWord >> (bitsLeft - 1)) & 1

    return set === 1
  }

  const inlineValue = () => {
    let value = 0
    let flagBits = flags

    for (let shift = 0; shift < 4; shift++) {
      flagBits = (flagBits << 1) & 0x1ff

      if (flagBits & 0x100) value = (value << 1) | (bit() ? 1 : 0)
    }

    let remaining = inlineBits
    let mask = 0

    while (remaining > 0) {
      mask = (mask << 1) | (bit() ? 1 : 0)
      remaining -= 1
    }

    return value | mask
  }

  for (;;) {
    let entryBits = 7
    let entry = (bitWord >> (bitsLeft - 7)) & 0x7f

    if ((entry & 0x40) === 0) {
      entryBits = 6
      entry >>= 1
    }

    fetchByte(entryBits)
    const repeat = (entry & 0xf) + 1
    const kind = entry >> 4

    if (kind === 0) {
      for (let index = 0; index < repeat; index++) out.push(incremental++)
    } else if (kind === 1) {
      for (let index = 0; index < repeat; index++) out.push(literal)
    } else if (kind === 2) {
      const value = inlineValue()

      for (let index = 0; index < repeat; index++) out.push(value)
    } else if (kind === 3) {
      let value = inlineValue()

      for (let index = 0; index < repeat; index++) out.push(value++)
    } else if (kind === 4) {
      let value = inlineValue()

      for (let index = 0; index < repeat; index++) out.push(value--)
    } else if (kind === 5) {
      for (let index = 0; index < repeat; index++) out.push(inlineValue())
    } else if (repeat === 0x10) {
      return Uint16Array.from(out)
    }
  }
}

/** Kosinski, used for the 256x256 chunk mappings (map256/*.kos). */
export function kosinskiDecompress(data: Uint8Array): Uint8Array {
  const cursor: Cursor = { pos: 0 }
  const out: number[] = []
  let bitWord = readWord(data, cursor)
  let bitsLeft = 16

  const bit = () => {
    if (bitsLeft === 0) {
      bitWord = readWord(data, cursor)
      bitsLeft = 16
    }

    const set = bitWord & 0x8000

    bitWord = (bitWord << 1) & 0xffff
    bitsLeft -= 1

    return set !== 0
  }

  for (;;) {
    if (bit()) {
      out.push(readByte(data, cursor))
      continue
    }

    let count: number
    let offset: number

    if (!bit()) {
      count = (bit() ? 2 : 0) | (bit() ? 1 : 0)
      offset = readByte(data, cursor) | 0xff00
    } else {
      const first = readByte(data, cursor)
      const second = readByte(data, cursor)

      offset = (((second & 7) << 8) | first) | 0xf000
      count = second >> 3

      if (count === 0) {
        if (second === 0) return Uint8Array.from(out)

        if (second === 1) continue

        count = readByte(data, cursor)
      }
    }

    count += 1

    for (let index = 0; index < count; index++) {
      const source = out.length - 0x1000 + (offset & 0xfff)

      out.push(out[source] ?? 0)
    }
  }
}

/**
 * Nemesis, used for 8x8 tiles (artnem/*.nem) and Sonic's sprite sheet
 * (artunc/Sonic.unc). Returns the raw 4bpp tile data.
 */
export function nemesisDecompress(data: Uint8Array): Uint8Array {
  const cursor: Cursor = { pos: 0 }
  let header = readWord(data, cursor)
  const xorMode = (header & 0x8000) !== 0
  const rows = (header & 0x7fff) * 2 * 8
  const table = new Map<number, { length: number; palette: number; repeat: number }>()

  for (;;) {
    const first = readByte(data, cursor)

    if (first === 0xff) break

    let entry = first

    for (;;) {
      const next = readByte(data, cursor)

      if (next & 0x80) {
        entry = next
        break
      }

      const repeat = (next >> 4) & 7
      const length = next & 0xf
      const code = data[cursor.pos] ?? 0

      cursor.pos += 1

      if (length === 8) {
        table.set(code, { length, palette: entry & 0xf, repeat })
        continue
      }

      const shift = 8 - length
      const start = code << shift
      const span = 1 << shift

      for (let index = 0; index < span; index++) table.set(start + index, { length, palette: entry & 0xf, repeat })
    }
  }

  const out = new Uint8Array(rows * 4)
  let bitWord = readWord(data, cursor)
  let bitsLeft = 16
  let written = 0
  let previous = 0

  const bit = (count: number) => {
    let value = 0

    for (let index = 0; index < count; index++) {
      if (bitsLeft === 0) {
        bitWord = readWord(data, cursor)
        bitsLeft = 16
      }

      const set = bitWord & 0x8000

      bitWord = (bitWord << 1) & 0xffff
      bitsLeft -= 1
      value = (value << 1) | (set ? 1 : 0)
    }

    return value
  }

  while (written < rows) {
    let code = 0
    let entry: { length: number; palette: number; repeat: number } | undefined

    for (let length = 1; length <= 8; length++) {
      code = (code << 1) | bit(1)
      entry = table.get(code)

      if (entry && entry.length === length) break
    }

    if (!entry) break

    let pixels = entry.repeat + 1

    while (pixels > 0 && written < rows) {
      const count = Math.min(8, pixels)
      let row = 0

      for (let index = 0; index < count; index++) row = (row << 4) | entry.palette
      row <<= 4 * (8 - count)

      const value = xorMode ? previous ^ row : row

      previous = value
      out[written * 4 + 0] = (value >>> 24) & 0xff
      out[written * 4 + 1] = (value >>> 16) & 0xff
      out[written * 4 + 2] = (value >>> 8) & 0xff
      out[written * 4 + 3] = value & 0xff
      written += 1
      pixels -= count
    }
  }

  return out
}

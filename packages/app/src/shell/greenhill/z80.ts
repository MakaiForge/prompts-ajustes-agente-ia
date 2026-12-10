// Exact numeric behaviour of the Mega Drive 68000, which Sonic 1's physics
// depends on: 16-bit words are signed, shifts are split into a word shift
// followed by a byte shift, and division is unsigned.

/** A 16-bit signed value, the way move.w/muls.w see it. */
export function s16(value: number): number {
  value &= 0xffff
  return value >= 0x8000 ? value - 0x10000 : value
}

/** A 16-bit unsigned value, the way move.w/divu see it. */
export function u16(value: number): number {
  return value & 0xffff
}

/** A byte in a register, the way move.b/addq.b/muls.b see it. */
export function s8(value: number): number {
  value &= 0xff
  return value >= 0x80 ? value - 0x100 : value
}

/** muls.w: signed 16 x 16 -> signed 32. */
export function mulsw(a: number, b: number): number {
  return Math.imul(s16(a), s16(b))
}

/** asr.l / asr.w / asr.b: arithmetic shift right of a signed value. */
export function asr(value: number, bits: number): number {
  return value >> bits
}

/** asl.l / asl.w / asl.b: shift left, keeping the result in the given width. */
export function asl(value: number, bits: number, width = 32): number {
  const mask = width === 32 ? -1 : (1 << width) - 1
  return ((value << bits) & mask) | 0
}

/**
 * The 68000's word division as used by CalcAngle: divu.w divides the unsigned
 * 32-bit long in the low half by the unsigned word, leaving the 16-bit quotient
 * in the low word (and the remainder in the high word).
 */
export function divu(long: number, word: number): number {
  if (word === 0) return 0
  return Math.floor((long >>> 0) / (word & 0xffff)) & 0xffff
}

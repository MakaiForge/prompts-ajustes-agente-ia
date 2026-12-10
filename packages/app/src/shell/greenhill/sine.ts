// Sine/cosine lookup exactly as the ROM computes it (CalcSine in Math.asm):
// Sine_Data holds sin(2*pi*i/256)*256 for i = 0..319 (the table wraps at 256),
// and cosine is sine advanced by a quarter turn.

let table: Int16Array | null = null

/** Loads the exact Sine_Data table extracted from the disassembly. */
export function setSineTable(data: Int16Array) {
  table = data
}

function sineWord(index: number): number {
  if (!table) throw new Error("sine table not loaded")
  return table[index & 0xff] ?? 0
}

/** CalcSine: returns { cos, sin } for an angle in the 256-step angle unit. */
export function calcSine(angle: number): { x: number; y: number } {
  const a = angle & 0xff
  return { x: sineWord(a + 0x40), y: sineWord(a) }
}

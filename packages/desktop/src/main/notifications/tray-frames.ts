// The animated tray icon is the source GIF, pre-split into numbered PNGs (frame-00.png, ...).
export function frameFileName(index: number) {
  return `frame-${String(index).padStart(2, "0")}.png`
}

// The frames present in a directory listing, in draw order, stopping at the first gap.
export function orderedFrames(names: readonly string[]) {
  const present = new Set(names)
  const frames: string[] = []

  for (let index = 0; present.has(frameFileName(index)); index++) frames.push(frameFileName(index))

  return frames
}

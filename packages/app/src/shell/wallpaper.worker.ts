/// <reference lib="webworker" />

// Shrinks a chosen photo off the renderer: decoding a multi-MB image and re-encoding it as JPEG blocks the main
// thread, which is what froze the interface while picking a wallpaper.
//
// An animated image (gif, animated webp, apng) is never re-encoded as JPEG: that keeps only the first frame and
// loses the animation. It is passed through unchanged, scaled only if it is larger than the screen.

type ShrinkResult = { ok: true; dataUrl: string; mime: string } | { ok: false; message: string }

const MAX = 1920

self.onmessage = async (event: MessageEvent<File>) => {
  const file = event.data

  try {
    const dataUrl = await shrink(file)

    // SAFETY: a data URL always starts with "data:<type>;", so the split always yields the media type.
    const mime = dataUrl.slice(5, dataUrl.indexOf(";")) || "image/jpeg"

    self.postMessage({ ok: true as const, dataUrl, mime } satisfies ShrinkResult)
  } catch (error) {
    self.postMessage({ ok: false as const, message: error instanceof Error ? error.message : String(error) } satisfies ShrinkResult)
  }
}

async function shrink(file: File) {
  // An animated photo is kept byte-for-byte: re-encoding would drop every frame after the first.
  if (await isAnimated(file)) return blobToDataUrl(file)

  const bitmap = await createImageBitmap(file)

  try {
    const scale = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height))
    const canvas = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)))
    const context = canvas.getContext("2d")

    if (!context) throw new Error("canvas 2d indisponível")

    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.82 })

    return blobToDataUrl(blob)
  } finally {
    // A full-resolution decoded photo is tens of MB; release it once it has been drawn.
    bitmap.close()
  }
}

// APNG (png with an acTL chunk), animated webp (ANIM chunk) and gif (multiple image descriptors).
async function isAnimated(file: File) {
  if (file.type === "image/gif") return true

  const bytes = new Uint8Array(await file.slice(0, 64 * 1024).arrayBuffer())

  if (file.type === "image/png" || file.type === "image/apng") return contains(bytes, [0x61, 0x63, 0x54, 0x4c])
  if (file.type === "image/webp") return contains(bytes, [0x41, 0x4e, 0x49, 0x4d]) || contains(bytes, [0x41, 0x4e, 0x4d, 0x46])

  return false
}

function contains(haystack: Uint8Array, needle: number[]) {
  outer: for (let i = 0; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) if (haystack[i + j] !== needle[j]) continue outer
    return true
  }

  return false
}

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export {}

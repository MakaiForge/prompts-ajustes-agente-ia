// Pure helpers for the wallpaper rotation, kept apart from app.ts so they can be tested without Electron.
export type WallpaperOrder = "random" | "name" | "animated-first"

export type WallpaperEntry = { readonly folder: string; readonly name: string }

// Animated formats are gif, apng and animated webp.
export function isAnimated(name: string) {
  return /\.(gif|apng|webp)$/i.test(name)
}

export function isWallpaper(name: string) {
  return /\.(png|jpe?g|webp|gif|bmp|apng)$/i.test(name)
}

// The minimum readdir shape, so the walk is testable without touching the disk.
type DirEntry = { readonly name: string; isDirectory(): boolean }

/**
 * Every image under the folders, however deep: a folder of folders is walked entirely. Symlinked
 * directories are skipped (a link back up would loop), and hidden entries are ignored.
 */
export async function collectWallpapers(
  folders: readonly string[],
  readdir: (directory: string) => Promise<readonly DirEntry[]>,
  options: { readonly maxEntries?: number } = {},
): Promise<WallpaperEntry[]> {
  const max = options.maxEntries ?? 1_000_000
  const found: WallpaperEntry[] = []

  for (const root of folders) {
    const stack = [root]

    while (stack.length > 0 && found.length < max) {
      const directory = stack.pop()!

      let entries: readonly DirEntry[]
      try {
        entries = await readdir(directory)
      } catch {
        continue
      }

      for (const entry of entries) {
        if (entry.name.startsWith(".")) continue

        if (entry.isDirectory()) stack.push(join(directory, entry.name))
        else if (isWallpaper(entry.name)) found.push({ folder: directory, name: entry.name })
      }
    }
  }

  return found
}

// The saved scan: the folders once, then each entry as [folder index, file name], so a folder with
// hundreds of thousands of photos is a compact JSON file instead of a repeated path per line.
export type WallpaperCache = { readonly folders: string[]; readonly entries: WallpaperEntry[] }

export function encodeWallpaperCache(folders: readonly string[], entries: readonly WallpaperEntry[]) {
  const index = new Map(folders.map((folder, position) => [folder, position]))
  const rows: [number, string][] = []

  for (const entry of entries) {
    const position = index.get(entry.folder)

    // Entries carry their own folder, so the folder list is rebuilt from them: never lose one.
    if (position === undefined) {
      const added = index.size
      index.set(entry.folder, added)
      rows.push([added, entry.name])
    } else rows.push([position, entry.name])
  }

  return JSON.stringify({ folders: [...index.keys()], entries: rows })
}

export function decodeWallpaperCache(raw: string): WallpaperCache | undefined {
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed.folders) || !Array.isArray(parsed.entries)) return undefined

    const folders = parsed.folders.filter((folder: unknown): folder is string => typeof folder === "string")
    const entries: WallpaperEntry[] = []

    for (const row of parsed.entries) {
      if (!Array.isArray(row) || row.length !== 2) continue
      const folder = folders[row[0]]
      if (folder === undefined || typeof row[1] !== "string") continue
      entries.push({ folder, name: row[1] })
    }

    return { folders, entries }
  } catch {
    return undefined
  }
}

// Only used to build nested paths; the app runs on Linux and Windows.
function join(directory: string, name: string) {
  const separator = directory.includes("\\") && !directory.includes("/") ? "\\" : "/"
  return directory.endsWith(separator) ? directory + name : directory + separator + name
}

// A cursor makes name and animated-first actually rotate instead of always returning the first file.
export type WallpaperCursor = { index: number }

/** Picks one photo from every folder as if they were one list: shuffled, by name, or animated first. */
export function pickWallpaper(
  entries: readonly WallpaperEntry[],
  order: WallpaperOrder,
  cursor: WallpaperCursor = { index: 0 },
): WallpaperEntry {
  if (entries.length === 0) throw new Error("no wallpaper entries")

  // A plain comparison is far faster than localeCompare over hundreds of thousands of names.
  const sorted = [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))

  if (order === "random") return entries[Math.floor(Math.random() * entries.length)]

  const animated = sorted.filter((entry) => isAnimated(entry.name))
  const pool = order === "animated-first" && animated.length > 0 ? animated : sorted
  const picked = pool[cursor.index % pool.length]
  cursor.index = (cursor.index + 1) % pool.length

  return picked
}

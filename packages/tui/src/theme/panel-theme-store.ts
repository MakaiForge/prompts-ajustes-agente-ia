import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { createSignal } from "solid-js"
import { Flock } from "@opencode/util/flock"
import { Global } from "@opencode/util/global"

export const PANEL_THEME_IDS = ["marinho", "meia-noite", "cyberpunk", "vaporwave"] as const
export type PanelThemeId = (typeof PANEL_THEME_IDS)[number]

export const PANEL_THEME_META: Record<
  PanelThemeId,
  { label: string; description: string; bg: string; fg: string; kitty: string }
> = {
  marinho: {
    label: "Marinho",
    description: "Azul padrão do fork — discreto e estável.",
    bg: "#0b1b34",
    fg: "#e8f0ff",
    kitty: "#0b1b34@0.64 #102442@0.58 #09172d@0.68 #071327@0.72 #0b1c35@0.66 #060f20@0.76",
  },
  "meia-noite": {
    label: "Meia-noite",
    description: "Azul profundo, contraste baixo para sessões longas.",
    bg: "#071327",
    fg: "#dae7ff",
    kitty: "#071327@0.72 #0b1c35@0.66 #060f20@0.76 #0b1b34@0.64 #102442@0.58 #09172d@0.68",
  },
  cyberpunk: {
    label: "Cyberpunk",
    description: "Neon magenta/ciano — alto contraste.",
    bg: "#28113f",
    fg: "#ff39ba",
    kitty: "#28113f@0.68 #102b40@0.59 #301039@0.73 #271747@0.62 #3a2053@0.56 #1c214c@0.67",
  },
  vaporwave: {
    label: "Vaporwave",
    description: "Neon roxo/rosa — alto contraste.",
    bg: "#271747",
    fg: "#e296ff",
    kitty: "#271747@0.62 #3a2053@0.56 #1c214c@0.67 #28113f@0.68 #102b40@0.59 #301039@0.73",
  },
}

export function findPanelTheme(value: string | undefined | null): PanelThemeId | undefined {
  if (!value) return undefined
  const normalized = value.trim().toLowerCase()
  if ((PANEL_THEME_IDS as readonly string[]).includes(normalized)) return normalized as PanelThemeId
  if (normalized === "meianoite" || normalized === "meia noite") return "meia-noite"
  if (normalized === "azul" || normalized === "default") return "marinho"
  return undefined
}

function configPath() {
  return path.join(Global.Path.config, "panel-theme.json")
}

function readInitial(): PanelThemeId {
  const fromEnv = findPanelTheme(process.env.MAKAICODE_PANEL_THEME)
  if (fromEnv) return fromEnv
  try {
    const file = configPath()
    if (existsSync(file)) {
      const parsed = JSON.parse(readFileSync(file, "utf8")) as { theme?: string }
      const fromFile = findPanelTheme(parsed.theme)
      if (fromFile) return fromFile
    }
  } catch {
    // config ausente/corrompida cai no padrão
  }
  return "marinho"
}

const [current, setCurrent] = createSignal<PanelThemeId>(readInitial())

// Keep a few recent backups instead of one per write (they piled up before).
function writeBackup(file: string, original: string, keep = 5) {
  try {
    writeFileSync(`${file}.pre-thema-${Date.now()}`, original)
    const dir = path.dirname(file)
    const base = path.basename(file) + ".pre-thema-"
    const old = readdirSync(dir)
      .filter((n) => n.startsWith(base))
      .sort()
      .slice(0, -keep)
    for (const n of old) rmSync(path.join(dir, n), { force: true })
  } catch {}
}

async function syncKitty(id: PanelThemeId) {
  const file = process.env.MAKAI_KITTY_CONFIG
  if (!file || !existsSync(file)) return
  // Serialize with the CLI (makai thema), which writes the same kitty.conf. Without the lock the two
  // do read-modify-write at once and one clobbers the other, so the terminal theme "reverts".
  await Flock.withLock("kitty-theme", async () => {
    const original = await readFile(file, "utf8")
    const line = `transparent_background_colors ${PANEL_THEME_META[id].kitty}`
    const lines = original.split(/\r?\n/)
    let found = false
    const next = lines.map((entry: string) => {
      if (/^\s*transparent_background_colors\b/.test(entry)) {
        found = true
        return line
      }
      return entry
    })
    if (!found) next.push(line)
    writeBackup(file, original)
    await writeFile(file, next.join("\n"))
  }, { dir: path.join(Global.Path.state, "locks") })
}

export const panelTheme = {
  id: current,
  label: () => PANEL_THEME_META[current()].label,

  /** Prévia enquanto o usuário navega pelo seletor (não grava em disco). */
  preview(id: PanelThemeId) {
    setCurrent(id)
    process.env.MAKAICODE_PANEL_THEME = id
  },

  /** Reverte a prévia quando o seletor é cancelado. */
  revert(id: PanelThemeId) {
    setCurrent(id)
    process.env.MAKAICODE_PANEL_THEME = id
  },

  /** Aplica, persiste e sincroniza o Kitty. */
  async commit(id: PanelThemeId) {
    setCurrent(id)
    process.env.MAKAICODE_PANEL_THEME = id
    try {
      await mkdir(Global.Path.config, { recursive: true })
      await writeFile(configPath(), JSON.stringify({ theme: id }, null, 2) + "\n")
      await syncKitty(id)
    } catch {
      // a troca visual já aconteceu; falha de disco não deve derrubar a TUI
    }
  },
}

import { existsSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { Flock } from "@opencode/util/flock"
import { Global } from "@opencode/util/global"

export const PANEL_THEMES = [
  {
    id: "marinho",
    label: "Marinho (azul padrão)",
    kitty: "#0b1b34@0.64 #102442@0.58 #09172d@0.68 #071327@0.72 #0b1c35@0.66 #060f20@0.76",
  },
  {
    id: "meia-noite",
    label: "Meia-noite (azul profundo)",
    kitty: "#071327@0.72 #0b1c35@0.66 #060f20@0.76 #0b1b34@0.64 #102442@0.58 #09172d@0.68",
  },
  {
    id: "cyberpunk",
    label: "Cyberpunk (neon magenta/ciano)",
    kitty: "#28113f@0.68 #102b40@0.59 #301039@0.73 #271747@0.62 #3a2053@0.56 #1c214c@0.67",
  },
  {
    id: "vaporwave",
    label: "Vaporwave (neon roxo/rosa)",
    kitty: "#271747@0.62 #3a2053@0.56 #1c214c@0.67 #28113f@0.68 #102b40@0.59 #301039@0.73",
  },
] as const

export type PanelThemeId = (typeof PANEL_THEMES)[number]["id"]

const CONFIG_FILE = "panel-theme.json"
const DEFAULT_THEME: PanelThemeId = "marinho"

export interface PanelThemeConfig {
  theme: PanelThemeId
}

function isPanelThemeId(value: unknown): value is PanelThemeId {
  return typeof value === "string" && PANEL_THEMES.some((theme) => theme.id === value)
}

export function findPanelTheme(value: string | undefined): PanelThemeId | undefined {
  if (!value) return undefined
  const normalized = value.trim().toLowerCase()
  if (isPanelThemeId(normalized)) return normalized
  if (normalized === "meianoite" || normalized === "meia noite") return "meia-noite"
  if (normalized === "azul") return "marinho"
  return undefined
}

export async function loadPanelThemeConfig(): Promise<PanelThemeConfig> {
  const configPath = path.join(Global.Path.config, CONFIG_FILE)
  if (!existsSync(configPath)) return { theme: DEFAULT_THEME }
  try {
    const parsed = JSON.parse(await readFile(configPath, "utf8")) as Partial<PanelThemeConfig>
    return { theme: isPanelThemeId(parsed.theme) ? parsed.theme : DEFAULT_THEME }
  } catch {
    return { theme: DEFAULT_THEME }
  }
}

export async function setPanelTheme(theme: PanelThemeId): Promise<void> {
  const configPath = path.join(Global.Path.config, CONFIG_FILE)
  await mkdir(Global.Path.config, { recursive: true }).catch(() => {})
  await writeFile(configPath, JSON.stringify({ theme }, null, 2) + "\n")
}

export function kittyColorsFor(theme: PanelThemeId): string {
  return PANEL_THEMES.find((item) => item.id === theme)?.kitty ?? PANEL_THEMES[0].kitty
}

export async function applyKittyTheme(theme: PanelThemeId): Promise<string | undefined> {
  const configPath =
    process.env.MAKAI_KITTY_CONFIG || path.join(os.homedir(), ".config", "kitty", "kitty.conf")
  if (!existsSync(configPath)) return undefined

  // Same lock key as the TUI (panel-theme-store.ts): both write this kitty.conf, and unserialized
  // read-modify-write made one clobber the other so the terminal theme "reverted".
  await Flock.withLock("kitty-theme", async () => {
    const original = await readFile(configPath, "utf8")
    const line = `transparent_background_colors ${kittyColorsFor(theme)}`
    const lines = original.split(/\r?\n/)
    let found = false
    const next = lines.map((entry) => {
      if (/^\s*transparent_background_colors\b/.test(entry)) {
        found = true
        return line
      }
      return entry
    })
    if (!found) next.push(line)

    try {
      writeFileSync(`${configPath}.pre-thema-${Date.now()}`, original)
      const dir = path.dirname(configPath)
      const base = path.basename(configPath) + ".pre-thema-"
      const old = readdirSync(dir)
        .filter((n) => n.startsWith(base))
        .sort()
        .slice(0, -5)
      for (const n of old) rmSync(path.join(dir, n), { force: true })
    } catch {}
    await writeFile(configPath, next.join("\n"))
  }, { dir: path.join(Global.Path.state, "locks") })
  return configPath
}

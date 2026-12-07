import { Effect, Option } from "effect"
import { isCancel, select } from "@clack/prompts"
import { Commands } from "../commands"
import { Runtime } from "../../framework/runtime"
import {
  PANEL_THEMES,
  applyKittyTheme,
  findPanelTheme,
  loadPanelThemeConfig,
  setPanelTheme,
  type PanelThemeId,
} from "../../panel-theme-config"

export default Runtime.handler(
  Commands.commands.thema,
  Effect.fn("cli.thema")(function* (input) {
    const explicit = findPanelTheme(Option.getOrUndefined(input.tema))
    const current = yield* Effect.promise(() => loadPanelThemeConfig())

    let chosen: PanelThemeId | undefined = explicit
    if (!chosen) {
      const answer = yield* Effect.promise(() =>
        select({
          message: "Escolha o tema dos painéis:",
          options: PANEL_THEMES.map((theme) => ({
            label: `${theme.label}${theme.id === current.theme ? " (atual)" : ""}`,
            value: theme.id,
          })),
          initialValue: current.theme,
        }),
      )
      if (isCancel(answer)) return
      chosen = answer as PanelThemeId
    }

    if (!findPanelTheme(chosen)) {
      yield* Effect.sync(() =>
        console.log(`Tema inválido: ${chosen}. Use: ${PANEL_THEMES.map((theme) => theme.id).join(", ")}`),
      )
      return
    }

    yield* Effect.promise(() => setPanelTheme(chosen!))
    const kitty = yield* Effect.promise(() => applyKittyTheme(chosen!))

    yield* Effect.sync(() => {
      console.log(`✅ Tema "${chosen}" salvo como padrão.`)
      console.log("   Abra uma nova sessão/janela do Kitty para ver as cores aplicadas.")
      if (kitty) console.log(`   Kitty sincronizado: ${kitty}`)
      else console.log("   kitty.conf não encontrado; ajuste transparent_background_colors manualmente se usar Kitty.")
    })
  }),
)

import { RGBA } from "@opentui/core"
import { onCleanup } from "solid-js"
import {
  PANEL_THEME_IDS,
  PANEL_THEME_META,
  panelTheme,
  type PanelThemeId,
} from "../theme/panel-theme-store"
import { DialogSelect, type DialogSelectRef } from "../ui/dialog-select"
import { useDialog } from "../ui/dialog"
import { useToast } from "../ui/toast"

export function DialogThema() {
  const dialog = useDialog()
  const toast = useToast()
  const initial = panelTheme.id()
  let confirmed = false
  let ref!: DialogSelectRef<PanelThemeId>

  const options = PANEL_THEME_IDS.map((id) => {
    const meta = PANEL_THEME_META[id]
    return {
      title: `${meta.label}${id === initial ? " (atual)" : ""}`,
      value: id,
      description: meta.description,
      bg: RGBA.fromHex(meta.bg),
      fg: RGBA.fromHex(meta.fg),
    }
  })

  onCleanup(() => {
    if (!confirmed) panelTheme.revert(initial)
  })

  return (
    <DialogSelect
      title="Tema dos painéis"
      placeholder="Escolha um tema"
      options={options}
      current={initial}
      onMove={(option) => panelTheme.preview(option.value)}
      onFilter={(query) => {
        const first = ref?.filtered[0]
        panelTheme.preview(query.length === 0 || !first ? initial : first.value)
      }}
      onCancel={() => {
        confirmed = true
        panelTheme.revert(initial)
      }}
      onSelect={(option) => {
        confirmed = true
        void panelTheme.commit(option.value).then(() => {
          toast.show({
            variant: "success",
            title: "Tema",
            message: `${PANEL_THEME_META[option.value].label} aplicado`,
            duration: 3000,
          })
        })
        dialog.clear()
      }}
      ref={(value) => {
        ref = value
      }}
    />
  )
}

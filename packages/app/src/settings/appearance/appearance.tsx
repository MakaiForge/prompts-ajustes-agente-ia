import { Component, createSignal, For, onMount, Show } from "solid-js"
import { Button } from "@opencode/ui/button"
import { Select } from "@opencode/ui/select"
import { Switch } from "@opencode/ui/switch"
import { TextInput } from "@opencode/ui/text-input"
import { useLanguage } from "@/runtime/i18n/language"
import { ExternalLink } from "@/runtime/platform/external-link"
import { SettingsList } from "@/settings/list"
import { SettingsRow } from "@/settings/row"
import { createAppearanceSettingsController, type AppearanceSettingsController } from "@/settings/general/controllers"
import { usePlatform } from "@/runtime/platform/platform"
import { accentColor, accentStrength, setAccentColor, setAccentStrength } from "@/shell/accent"
import { setTextColor, setTextOpacity, setThinkingColor, textColors } from "@/shell/text-colors"
import {
  addWallpaperFolder,
  chooseWallpaper,
  controlsOpacity,
  fit,
  CHAT_OPACITY_LIMITS,
  INDICATOR_OPACITY_LIMITS,
  indicatorOpacity,
  INPUT_OPACITY_LIMITS,
  inputOpacity,
  messageOpacity,
  NAV_OPACITY_LIMITS,
  navOpacity,
  nextWallpaper,
  OPACITY_LIMITS,
  opacity,
  position,
  removeWallpaperFolder,
  rotation,
  setControlsOpacity,
  setFit,
  setIndicatorOpacity,
  setInputOpacity,
  setMessageOpacity,
  setNavOpacity,
  setOpacity,
  setThinkingOpacity,
  setPosition,
  setRotationInterval,
  setTransition,
  setTransitionMs,
  setWallpaper,
  setWallpaperFolder,
  setWallpaperOrder,
  thinkingOpacity,
  transition,
  transitionMs,
  wallpaper,
  type WallpaperFit,
  type WallpaperOrder,
  type WallpaperPosition,
  type WallpaperTransition,
} from "@/shell/wallpaper"
import "@/settings/settings.css"

const schemeOptions: ("system" | "light" | "dark")[] = ["system", "light", "dark"]

const fitOptions: { value: WallpaperFit; label: string }[] = [
  { value: "cover", label: "Preencher (pode cortar)" },
  { value: "contain", label: "Caber (foto inteira)" },
  { value: "fill", label: "Esticar (pode distorcer)" },
  { value: "auto", label: "Tamanho real" },
  { value: "tile", label: "Ladrilhar" },
]

const positionOptions: { value: WallpaperPosition; label: string }[] = [
  { value: "center", label: "Centro" },
  { value: "top", label: "Topo" },
  { value: "bottom", label: "Base" },
  { value: "left", label: "Esquerda" },
  { value: "right", label: "Direita" },
  { value: "top-left", label: "Topo esquerda" },
  { value: "top-right", label: "Topo direita" },
  { value: "bottom-left", label: "Base esquerda" },
  { value: "bottom-right", label: "Base direita" },
]

const transitionOptions: { value: WallpaperTransition; label: string }[] = [
  { value: "fade", label: "Fade (suave)" },
  { value: "blur", label: "Desfoque" },
  { value: "zoom", label: "Zoom" },
  { value: "slide", label: "Deslizar (lado a lado)" },
  { value: "slide-up", label: "Deslizar (para cima)" },
  { value: "rotate", label: "Girar" },
  { value: "dissolve", label: "Dissolver (wipe circular)" },
  { value: "none", label: "Sem transição" },
]

const orderOptions: { value: WallpaperOrder; label: string }[] = [
  { value: "random", label: "Aleatório" },
  { value: "name", label: "Por ordem de nome" },
  { value: "animated-first", label: "Animadas primeiro" },
]

const reduceMotionOptions = [
  { value: "system" as const, label: "settings.appearance.row.reduceMotion.system" as const },
  { value: "on" as const, label: "settings.appearance.row.reduceMotion.on" as const },
  { value: "off" as const, label: "settings.appearance.row.reduceMotion.off" as const },
]

const fontSettings = {
  ui: {
    action: "settings-ui-font",
    title: "settings.general.row.uiFont.title",
    description: "settings.general.row.uiFont.description",
    font: "ui",
    input: "setUI",
  },
  code: {
    action: "settings-code-font",
    title: "settings.general.row.font.title",
    description: "settings.general.row.font.description",
    font: "code",
    input: "setCode",
  },
  terminal: {
    action: "settings-terminal-font",
    title: "settings.general.row.terminalFont.title",
    description: "settings.general.row.terminalFont.description",
    font: "terminal",
    input: "setTerminal",
  },
} as const

const FontSetting: Component<{
  kind: "ui" | "code" | "terminal"
  fonts: AppearanceSettingsController["fonts"]
}> = (props) => {
  const language = useLanguage()
  const config = () => fontSettings[props.kind]

  return (
    <SettingsRow title={language.t(config().title)} description={language.t(config().description)}>
      <div class="w-full sm:w-[220px]">
        <TextInput
          data-action={config().action}
          type="text"
          appearance="base"
          value={props.fonts[config().font]().value}
          onInput={(event) => props.fonts[config().input](event.currentTarget.value)}
          placeholder={props.fonts[config().font]().placeholder}
          spellcheck={false}
          autocorrect="off"
          autocomplete="off"
          autocapitalize="off"
          aria-label={language.t(config().title)}
          style={{ "font-family": props.fonts[config().font]().family }}
        />
      </div>
    </SettingsRow>
  )
}

export const SettingsAppearance: Component = () => {
  const language = useLanguage()
  const platform = usePlatform()
  const appearance = createAppearanceSettingsController()

  // Adding keeps the folders already chosen; the first one is also written to the legacy `folder`.
  const pickFolder = async () => {
    if (platform.platform !== "desktop") return
    const picked = await platform.openDirectoryPickerDialog({ title: "Pasta de imagens" })
    const folder = Array.isArray(picked) ? picked[0] : picked

    if (folder) await addWallpaperFolder(platform, folder)
  }

  const rotationFolders = () =>
    rotation().folders ?? (rotation().folder ? [rotation().folder] : []).filter((folder): folder is string => !!folder)

  // The window's own opacity (transparency to the desktop). Reading and saving go through the desktop
  // platform; the value only takes effect when the window is recreated, so the row offers a restart.
  const [windowOpacity, setWindowOpacityValue] = createSignal(100)
  onMount(() => void platform.windowOpacity?.().then(setWindowOpacityValue))
  const saveWindowOpacity = (value: number) => {
    setWindowOpacityValue(value)
    void platform.setWindowOpacity?.(value)
  }

  return (
    <>
      <div class="settings-tab-header">
        <div class="settings-tab-header-row">
          <div class="flex flex-col gap-1">
            <h2 class="settings-tab-title">{language.t("settings.general.section.appearance")}</h2>
            <span class="text-11-regular text-v2-text-text-muted">{language.t("settings.appearance.description")}</span>
          </div>
        </div>
      </div>

      <div class="settings-tab-body">
        <div class="settings-section">
          <SettingsList>
            <SettingsRow
              title={language.t("settings.general.row.colorScheme.title")}
              description={language.t("settings.general.row.colorScheme.description")}
            >
              <Select
                data-action="settings-color-scheme"
                options={schemeOptions}
                current={schemeOptions.find((option) => option === appearance.scheme.current())}
                placement="bottom-end"
                gutter={6}
                label={(option) => {
                  if (option === "system") return language.t("theme.scheme.system")

                  if (option === "light") return language.t("theme.scheme.light")

                  return language.t("theme.scheme.dark")
                }}
                onSelect={(option) => option && appearance.scheme.select(option)}
              />
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.general.row.theme.title")}
              description={
                <>
                  {language.t("settings.general.row.theme.description")}{" "}
                  <ExternalLink class="settings-link" href="https://opencode.ai/docs/themes">
                    {language.t("common.learnMore")}
                  </ExternalLink>
                </>
              }
            >
              <Select
                data-action="settings-theme"
                options={appearance.theme.options()}
                current={appearance.theme.current()}
                placement="bottom-end"
                gutter={6}
                value={(option) => option.id}
                label={(option) => option.name}
                onSelect={appearance.theme.select}
              />
            </SettingsRow>

            <SettingsRow
              title="Cor de destaque"
              description="Recolore foco, ícones ativos, links e a chuva do Matrix sem trocar o resto do tema. Vazio usa a cor do tema."
            >
              <div class="flex items-center gap-2">
                <input
                  data-action="settings-accent-color"
                  type="color"
                  aria-label="Cor de destaque"
                  value={accentColor() ?? "#39ff88"}
                  onInput={(event) => setAccentColor(event.currentTarget.value)}
                  class="h-8 w-10 cursor-pointer rounded border border-v2-border-border-base bg-transparent"
                />
                <Show when={accentColor()}>
                  <Button variant="ghost" size="small" onClick={() => setAccentColor(null)}>
                    Usar do tema
                  </Button>
                </Show>
              </div>
            </SettingsRow>

            <SettingsRow
              title="Intensidade da cor de destaque"
              description="Mistura a cor escolhida com a do tema. Em 100% vale exatamente a cor; abaixo, o matiz do tema ainda aparece."
            >
              <div class="flex items-center gap-3">
                <input
                  data-action="settings-accent-strength"
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={accentStrength()}
                  aria-label="Intensidade da cor de destaque"
                  onInput={(event) => setAccentStrength(Number(event.currentTarget.value))}
                  class="w-40 accent-[var(--v2-text-text-accent)]"
                />
                <span class="w-10 text-right text-11-regular tabular-nums text-v2-text-text-muted">
                  {accentStrength()}%
                </span>
              </div>
            </SettingsRow>

            <SettingsRow
              title="Cor do texto"
              description="Recolore as mensagens do chat sem mexer no resto da interface."
            >
              <div class="flex items-center gap-2">
                <input
                  data-action="settings-text-color"
                  type="color"
                  aria-label="Cor do texto"
                  value={textColors.text() ?? "#e6e6e6"}
                  onInput={(event) => setTextColor(event.currentTarget.value)}
                  class="h-8 w-10 cursor-pointer rounded border border-v2-border-border-base bg-transparent"
                />
                <Show when={textColors.text()}>
                  <Button variant="ghost" size="small" onClick={() => setTextColor(null)}>
                    Usar do tema
                  </Button>
                </Show>
              </div>
            </SettingsRow>

            <SettingsRow
              title="Cor do pensamento"
              description="Recolore o raciocínio do modelo, separado do texto da resposta."
            >
              <div class="flex items-center gap-2">
                <input
                  data-action="settings-thinking-color"
                  type="color"
                  aria-label="Cor do pensamento"
                  value={textColors.thinking() ?? "#9b9b9b"}
                  onInput={(event) => setThinkingColor(event.currentTarget.value)}
                  class="h-8 w-10 cursor-pointer rounded border border-v2-border-border-base bg-transparent"
                />
                <Show when={textColors.thinking()}>
                  <Button variant="ghost" size="small" onClick={() => setThinkingColor(null)}>
                    Usar do tema
                  </Button>
                </Show>
              </div>
            </SettingsRow>

            <SettingsRow
              title="Opacidade do texto"
              description="De 40% a 100%. Diminui só o texto do chat e o pensamento; a interface continua nítida."
            >
              <div class="flex items-center gap-3">
                <input
                  data-action="settings-text-opacity"
                  type="range"
                  min="40"
                  max="100"
                  step="5"
                  value={textColors.opacity()}
                  aria-label="Opacidade do texto"
                  onInput={(event) => setTextOpacity(Number(event.currentTarget.value))}
                  class="w-40 accent-[var(--v2-text-text-accent)]"
                />
                <span class="w-10 text-right text-11-regular tabular-nums text-v2-text-text-muted">
                  {textColors.opacity()}%
                </span>
              </div>
            </SettingsRow>

            <SettingsRow
              title="Imagem de fundo"
              description="Foto exibida atrás da interface, como o fundo do terminal kitty."
            >
              <div class="flex items-center gap-2">
                <Show when={wallpaper()}>
                  {(value) => <img src={value()} alt="" class="h-7 w-12 rounded object-cover" />}
                </Show>
                <Button variant="ghost" size="small" onClick={() => void chooseWallpaper(platform)}>
                  Escolher
                </Button>
                <Show when={wallpaper()}>
                  <Button variant="ghost" size="small" onClick={() => setWallpaper(null)}>
                    Remover
                  </Button>
                </Show>
              </div>
            </SettingsRow>

            <SettingsRow
              title="Opacidade do fundo"
              description={`Quanto as superfícies do app escurecem sobre a foto. Nunca fica 100% opaco: no máximo ${OPACITY_LIMITS.max}%.`}
            >
              <div class="flex items-center gap-3">
                <input
                  data-action="settings-wallpaper-opacity"
                  type="range"
                  min={OPACITY_LIMITS.min}
                  max={OPACITY_LIMITS.max}
                  step="1"
                  value={opacity()}
                  aria-label="Opacidade do fundo"
                  onInput={(event) => setOpacity(Number(event.currentTarget.value))}
                  class="w-40 accent-[var(--v2-text-text-accent)]"
                />
                <span class="w-10 text-right text-11-regular tabular-nums text-v2-text-text-muted">{opacity()}%</span>
              </div>
            </SettingsRow>

            <SettingsRow
              title="Onde fica a transparência"
              description="wallpaper.css casa html[data-makai-wallpaper-active] .bg-v2-background-bg-* e mistura cada token com transparent pela opacidade. O atributo é posto por applyActive() em wallpaper.tsx sempre que há foto (animada ou não), porque com foto animada a imagem vai para o canvas e não para o CSS."
            >
              <span class="text-11-regular text-v2-text-text-muted">wallpaper.css + wallpaper.tsx</span>
            </SettingsRow>

            <SettingsRow
              title="Correção: seletores com vírgula"
              description="Um grupo como html[data-makai-wallpaper-active], html[data-makai-wallpaper-base] .bg-... só casava o segundo seletor: com foto animada não havia base, então as superfícies ficavam opacas. Agora cada seletor do grupo casa o descendente para os dois atributos."
            >
              <span class="text-11-regular text-v2-text-text-muted">wallpaper.css</span>
            </SettingsRow>

            <SettingsRow
              title="Correção: animação parava no 1º frame"
              description="O orçamento de quadro era medido já no primeiro frame, que paga a inicialização do decoder: ele desistia e congelava a foto. Agora os primeiros quadros têm período de graça e o decoder já entrega a imagem no tamanho da janela."
            >
              <span class="text-11-regular text-v2-text-text-muted">wallpaper-player.worker.ts</span>
            </SettingsRow>

            <Show when={platform.platform === "desktop" && platform.windowOpacity}>
              <SettingsRow
                title="Transparência da janela"
                description="Deixa o próprio desktop aparecer atrás da janela (X11, Windows, macOS). No Wayland o compositor não suporta: a janela continua opaca. Aplica ao reiniciar a janela."
              >
                <div class="flex items-center gap-3">
                  <input
                    data-action="settings-window-opacity"
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={windowOpacity()}
                    aria-label="Transparência da janela"
                    onInput={(event) => saveWindowOpacity(Number(event.currentTarget.value))}
                    class="w-40 accent-[var(--v2-text-text-accent)]"
                  />
                  <span class="w-10 text-right text-11-regular tabular-nums text-v2-text-text-muted">
                    {windowOpacity()}%
                  </span>
                  <Show when={platform.restart}>
                    <Button variant="ghost" size="small" onClick={() => void platform.restart?.()}>
                      Reiniciar janela
                    </Button>
                  </Show>
                </div>
              </SettingsRow>
            </Show>

            <SettingsRow
              title="Opacidade dos controles"
              description="Botões, menus, abas e popovers. Separado do fundo para você ajustar cada um."
            >
              <div class="flex items-center gap-3">
                <input
                  data-action="settings-controls-opacity"
                  type="range"
                  min={OPACITY_LIMITS.min}
                  max={OPACITY_LIMITS.max}
                  step="1"
                  value={controlsOpacity()}
                  aria-label="Opacidade dos controles"
                  onInput={(event) => setControlsOpacity(Number(event.currentTarget.value))}
                  class="w-40 accent-[var(--v2-text-text-accent)]"
                />
                <span class="w-10 text-right text-11-regular tabular-nums text-v2-text-text-muted">
                  {controlsOpacity()}%
                </span>
              </div>
            </SettingsRow>

            <SettingsRow
              title="Opacidade da barra de digitação"
              description="A caixa onde você escreve as mensagens. Separada do fundo e dos controles, de 1% a 100%."
            >
              <div class="flex items-center gap-3">
                <input
                  data-action="settings-input-opacity"
                  type="range"
                  min={INPUT_OPACITY_LIMITS.min}
                  max={INPUT_OPACITY_LIMITS.max}
                  step="1"
                  value={inputOpacity()}
                  aria-label="Opacidade da barra de digitação"
                  onInput={(event) => setInputOpacity(Number(event.currentTarget.value))}
                  class="w-40 accent-[var(--v2-text-text-accent)]"
                />
                <span class="w-10 text-right text-11-regular tabular-nums text-v2-text-text-muted">
                  {inputOpacity()}%
                </span>
              </div>
            </SettingsRow>

            <SettingsRow
              title="Opacidade dos botões de navegação"
              description="Início, busca, nova sessão e configurações. Em 0% ficam transparentes; acima ganham um fundo."
            >
              <div class="flex items-center gap-3">
                <input
                  data-action="settings-nav-opacity"
                  type="range"
                  min={NAV_OPACITY_LIMITS.min}
                  max={NAV_OPACITY_LIMITS.max}
                  step="1"
                  value={navOpacity()}
                  aria-label="Opacidade dos botões de navegação"
                  onInput={(event) => setNavOpacity(Number(event.currentTarget.value))}
                  class="w-40 accent-[var(--v2-text-text-accent)]"
                />
                <span class="w-10 text-right text-11-regular tabular-nums text-v2-text-text-muted">{navOpacity()}%</span>
              </div>
            </SettingsRow>

            <SettingsRow
              title="Opacidade dos indicadores"
              description="Pontos e anel de trabalho da barra de status. Deixa os indicadores mais claros ou mais apagados."
            >
              <div class="flex items-center gap-3">
                <input
                  data-action="settings-indicator-opacity"
                  type="range"
                  min={INDICATOR_OPACITY_LIMITS.min}
                  max={INDICATOR_OPACITY_LIMITS.max}
                  step="1"
                  value={indicatorOpacity()}
                  aria-label="Opacidade dos indicadores"
                  onInput={(event) => setIndicatorOpacity(Number(event.currentTarget.value))}
                  class="w-40 accent-[var(--v2-text-text-accent)]"
                />
                <span class="w-10 text-right text-11-regular tabular-nums text-v2-text-text-muted">
                  {indicatorOpacity()}%
                </span>
              </div>
            </SettingsRow>

            <SettingsRow
              title="Opacidade da sua mensagem"
              description="A bolha com o que você escreve no chat. Funciona mesmo sem imagem de fundo."
            >
              <div class="flex items-center gap-3">
                <input
                  data-action="settings-message-opacity"
                  type="range"
                  min={CHAT_OPACITY_LIMITS.min}
                  max={CHAT_OPACITY_LIMITS.max}
                  step="1"
                  value={messageOpacity()}
                  aria-label="Opacidade da sua mensagem"
                  onInput={(event) => setMessageOpacity(Number(event.currentTarget.value))}
                  class="w-40 accent-[var(--v2-text-text-accent)]"
                />
                <span class="w-10 text-right text-11-regular tabular-nums text-v2-text-text-muted">
                  {messageOpacity()}%
                </span>
              </div>
            </SettingsRow>

            <SettingsRow
              title="Opacidade do pensamento"
              description="O raciocínio do modelo. Some com a opacidade do texto quando as duas estão abaixo de 100%."
            >
              <div class="flex items-center gap-3">
                <input
                  data-action="settings-thinking-opacity"
                  type="range"
                  min={CHAT_OPACITY_LIMITS.min}
                  max={CHAT_OPACITY_LIMITS.max}
                  step="1"
                  value={thinkingOpacity()}
                  aria-label="Opacidade do pensamento"
                  onInput={(event) => setThinkingOpacity(Number(event.currentTarget.value))}
                  class="w-40 accent-[var(--v2-text-text-accent)]"
                />
                <span class="w-10 text-right text-11-regular tabular-nums text-v2-text-text-muted">
                  {thinkingOpacity()}%
                </span>
              </div>
            </SettingsRow>

            <Show when={platform.platform === "desktop"}>
              <SettingsRow
                title="Pastas em rotação"
                description="Troca a foto de fundo entre as pastas, ou com Ctrl+Alt+W. Adicione quantas quiser."
              >
                <div class="flex flex-col gap-2">
                  <div class="flex items-center gap-2">
                    <Button variant="ghost" size="small" onClick={() => void pickFolder()}>
                      Adicionar pasta
                    </Button>
                    <Button variant="ghost" size="small" onClick={() => void nextWallpaper(platform)}>
                      Trocar agora
                    </Button>
                    <Show when={rotationFolders().length > 0}>
                      <Button variant="ghost" size="small" onClick={() => void setWallpaperFolder(platform, "")}>
                        Parar
                      </Button>
                    </Show>
                  </div>
                  <Show
                    when={rotationFolders().length > 0}
                    fallback={<span class="text-11-regular text-v2-text-text-muted">nenhuma pasta</span>}
                  >
                    <ul class="flex flex-col gap-1">
                      <For each={rotationFolders()}>
                        {(folder) => (
                          <li class="flex items-center justify-between gap-2 rounded border border-v2-border-border-base px-2 py-1">
                            <span class="max-w-[240px] truncate text-11-regular text-v2-text-text-muted" title={folder}>
                              {folder}
                            </span>
                            <Button
                              variant="ghost"
                              size="small"
                              aria-label={`Remover ${folder}`}
                              onClick={() => void removeWallpaperFolder(platform, folder)}
                            >
                              Remover
                            </Button>
                          </li>
                        )}
                      </For>
                    </ul>
                  </Show>
                </div>
              </SettingsRow>

              <Show when={rotationFolders().length > 0}>
                <SettingsRow
                  title="Ordem das fotos"
                  description="Aleatório embaralha; por nome segue a ordem dos arquivos; animadas primeiro prioriza GIF/APNG/WebP."
                >
                  <Select
                    data-action="settings-wallpaper-order"
                    options={orderOptions}
                    current={orderOptions.find((option) => option.value === (rotation().order ?? "random"))}
                    placement="bottom-end"
                    gutter={6}
                    value={(option) => option.value}
                    label={(option) => option.label}
                    onSelect={(option) => option && void setWallpaperOrder(platform, option.value)}
                  />
                </SettingsRow>
              </Show>
            </Show>

            <Show when={rotationFolders().length > 0}>
              <SettingsRow
                title="Intervalo da rotação"
                description="De 10 segundos a 10 minutos. Vale quando há uma pasta em rotação."
              >
                <div class="flex items-center gap-3">
                  <input
                    data-action="settings-wallpaper-interval"
                    type="range"
                    min="10"
                    max="600"
                    step="10"
                    value={Math.round((rotation().intervalMinutes ?? 2) * 60)}
                    aria-label="Intervalo da rotação"
                    onInput={(event) => void setRotationInterval(platform, Number(event.currentTarget.value))}
                    class="w-40 accent-[var(--v2-text-text-accent)]"
                  />
                  <span class="w-12 text-right text-11-regular tabular-nums text-v2-text-text-muted">
                    {Math.round((rotation().intervalMinutes ?? 2) * 60)}s
                  </span>
                </div>
              </SettingsRow>
            </Show>

            <Show when={wallpaper()}>
              <SettingsRow
                title="Enquadramento da foto"
                description="Como a imagem preenche a tela. 'Caber' mostra a foto inteira, sem cortar."
              >
                <Select
                  data-action="settings-wallpaper-fit"
                  options={fitOptions}
                  current={fitOptions.find((option) => option.value === fit())}
                  placement="bottom-end"
                  gutter={6}
                  value={(option) => option.value}
                  label={(option) => option.label}
                  onSelect={(option) => option && setFit(option.value)}
                />
              </SettingsRow>

              <SettingsRow title="Posição da foto" description="Onde a imagem se ancora na tela quando não é esticada.">
                <Select
                  data-action="settings-wallpaper-position"
                  options={positionOptions}
                  current={positionOptions.find((option) => option.value === position())}
                  placement="bottom-end"
                  gutter={6}
                  value={(option) => option.value}
                  label={(option) => option.label}
                  onSelect={(option) => option && setPosition(option.value)}
                />
              </SettingsRow>

              <SettingsRow
                title="Transição ao trocar a foto"
                description="A troca de imagem não é mais abrupta: a anterior sai com um efeito suave."
              >
                <Select
                  data-action="settings-wallpaper-transition"
                  options={transitionOptions}
                  current={transitionOptions.find((option) => option.value === transition())}
                  placement="bottom-end"
                  gutter={6}
                  value={(option) => option.value}
                  label={(option) => option.label}
                  onSelect={(option) => option && setTransition(option.value)}
                />
              </SettingsRow>

              <SettingsRow
                title="Duração da transição"
                description="De 0,1s a 2s. Quanto mais longo, mais suave a troca."
              >
                <div class="flex items-center gap-3">
                  <input
                    data-action="settings-wallpaper-transition-ms"
                    type="range"
                    min="100"
                    max="2000"
                    step="100"
                    value={transitionMs()}
                    aria-label="Duração da transição"
                    onInput={(event) => setTransitionMs(Number(event.currentTarget.value))}
                    class="w-40 accent-[var(--v2-text-text-accent)]"
                  />
                  <span class="w-12 text-right text-11-regular tabular-nums text-v2-text-text-muted">
                    {(transitionMs() / 1000).toFixed(1)}s
                  </span>
                </div>
              </SettingsRow>
            </Show>

            <FontSetting kind="ui" fonts={appearance.fonts} />
            <FontSetting kind="code" fonts={appearance.fonts} />
            <FontSetting kind="terminal" fonts={appearance.fonts} />

            <Show when={appearance.zoom.available()}>
              <SettingsRow
                title={language.t("settings.appearance.row.zoom.title")}
                description={language.t("settings.appearance.row.zoom.description")}
              >
                <Select
                  data-action="settings-zoom"
                  options={appearance.zoom.options}
                  current={appearance.zoom.current()}
                  placement="bottom-end"
                  gutter={6}
                  value={(level) => String(level)}
                  label={appearance.zoom.label}
                  onSelect={(level) => level && appearance.zoom.select(level)}
                />
              </SettingsRow>
            </Show>

            <SettingsRow
              title={language.t("settings.appearance.row.reduceMotion.title")}
              description={language.t("settings.appearance.row.reduceMotion.description")}
            >
              <Select
                data-action="settings-reduce-motion"
                options={reduceMotionOptions}
                current={reduceMotionOptions.find((option) => option.value === appearance.reduceMotion.current())}
                placement="bottom-end"
                gutter={6}
                value={(option) => option.value}
                label={(option) => language.t(option.label)}
                onSelect={(option) => option && appearance.reduceMotion.select(option.value)}
              />
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.appearance.row.reasoning.title")}
              description={language.t("settings.appearance.row.reasoning.description")}
            >
              <div data-action="settings-show-reasoning">
                <Switch
                  checked={appearance.showReasoning.current()}
                  onChange={(checked) => appearance.showReasoning.set(checked)}
                  hideLabel
                >
                  {language.t("settings.appearance.row.reasoning.title")}
                </Switch>
              </div>
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.appearance.row.particles.title")}
              description={language.t("settings.appearance.row.particles.description")}
            >
              <div class="flex items-center gap-3">
                <input
                  data-action="settings-particle-density"
                  type="range"
                  min={0}
                  max={120}
                  step="6"
                  value={appearance.particleDensity.current()}
                  aria-label={language.t("settings.appearance.row.particles.title")}
                  onInput={(event) => appearance.particleDensity.set(Number(event.currentTarget.value))}
                  class="w-40 accent-[var(--v2-text-text-accent)]"
                />
                <span class="w-10 text-right text-11-regular tabular-nums text-v2-text-text-muted">
                  {appearance.particleDensity.current()}
                </span>
              </div>
            </SettingsRow>

            <SettingsRow
              title="Intensidade dos efeitos"
              description="Quão forte brilham os efeitos do tema (neon, cores psicodélicas do cyberpunk/vaporwave). 0 deixa tudo sóbrio."
            >
              <div class="flex items-center gap-3">
                <input
                  data-action="settings-effect-intensity"
                  type="range"
                  min={0}
                  max={100}
                  step="5"
                  value={appearance.effectIntensity.current()}
                  aria-label="Intensidade dos efeitos"
                  onInput={(event) => appearance.effectIntensity.set(Number(event.currentTarget.value))}
                  class="w-40 accent-[var(--v2-text-text-accent)]"
                />
                <span class="w-10 text-right text-11-regular tabular-nums text-v2-text-text-muted">
                  {appearance.effectIntensity.current()}%
                </span>
              </div>
            </SettingsRow>
          </SettingsList>
        </div>
      </div>
    </>
  )
}

# MakaiCode Forge — Motor de Emuladores

## Objetivo
Documentar o motor de emuladores do MakaiCode Forge que gerencia 31 emuladores em 8 categorias de plataforma, com auto-install, RetroArch/libretro support, e detection de ROMs.

## Conceitos-chave
- **RunnerDefinition**: Interface que define cada emulador — `id`, `humanName`, `description`, `category`, `platforms`, `runnerType` (`standalone` | `libretro`), `repo` (GitHub), `downloadUrl`, `executablePath`, `launchArgs`, `assetPattern`, `romSites`.
- **RunnerCategory**: União de categorias — `nintendo`, `sony`, `sega`, `arcade`, `computers`, `microsoft`, `multi`, `obscure`.
- **RunnerStatus**: Estado de runtime — `isInstalled`, `installedVersion`, `latestVersion`, `updateAvailable`, `installPath`.
- **Libretro Core**: Núcleo de emulação retro (`.so`) que roda dentro do RetroArch AppImage.
- **Asset Pattern**: Regex para encontrar o executável do emulador dentro de arquivos baixados (`.tar.gz`, `.zip`, `.AppImage`).

## Como funciona

### Instalação de emuladores
1. `installRunner(def, onProgress, onStatus)` — download + extração + configuração
2. Fontes de download em ordem de prioridade:
   - `definition.downloadUrl` — URL direta
   - `definition.repo` — GitHub releases (HEAD redirect + expanded_assets scraping)
   - `definition.isPaid` — erro com URL de compra
   - `definition.isAbandoned` — erro com nota de instalação manual
3. Formatos suportados: `.tar.gz`, `.tgz`, `.tar.xz`, `.txz`, `.zip`, `.deb`, `.AppImage`, `.desktop`
4. Casos especiais:
   - **Libretro cores**: Baixa RetroArch AppImage, coloca `.so` em `cores/`, cria `launcher.sh` wrapper
   - **Deb extraction**: Usa `ar x` → extrai `data.tar.*` com strip correto
   - **Flatten**: Se extração cria subdir única, move conteúdo para cima

### Atualização de emuladores
- `checkForRunnerUpdates(runnerId?)` — queries GitHub API `/releases/latest`
- `hasUpdatesAvailable()` — boolean check
- `shouldCheckForUpdates()` — 24h cooldown persistido em `runners/.last-update-check`

### Launch de jogos
- `launchGame(runnerId, romPath, onExit)` — spawna emulador com ROM
- `closeRunner(runnerId)` — mata processo (SIGTERM → SIGKILL)
- `isInstalled(runnerId)` / `getInstalledVersions()` — consulta de estado instalado

### Emuladores por categoria
| Categoria | Emuladores |
|---|---|
| **Nintendo (10)** | bsnes, cemu (Wii U), dolphin (GC/Wii), melonds (DS), mesen (NES/SNES), mgba (GBA), mupen64plus (N64), ryujinx (Switch), snes9x (SNES), zsnes (SNES) |
| **Sony (5)** | duckstation (PS1), pcsx2 (PS2), ppsspp (PSP), rpcs3 (PS3), vita3k (Vita) |
| **Sega (4)** | ... |
| **Arcade (3)** | ... |
| **Computers (4)** | ... |
| **Microsoft (2)** | ... |
| **Multi (2)** | ... |
| **Obscure (1)** | ... |

## Ideias reutilizáveis para MakaiCode
- O padrão de runner definitions (JSON definitions with repo/download/assetPattern) pode ser usado para gerenciar qualquer runtime externo no MakaiCode Wallpaper Engine
- O sistema de libretro cores (wrapper .sh + .so) é um padrão de abstração interessante
- O 24h update check cooldown pode ser aplicado a qualquer sistema de verificação de updates

## O que NÃO se aplica
- Formatos de shader WE — emuladores não lidam com shaders de wallpaper
- Protocolos de desktop — emulação é isolada do window manager
- Renderização GPU wgpu — emuladores usam seus próprios backends (OpenGL, Vulkan, D3D)
- Gerenciamento de ROMs — MakaiCode Forge faz launch, não armazena ROMs
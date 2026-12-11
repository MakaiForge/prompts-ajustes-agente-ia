## Objetivo
Documentar como a UI Electron (main process) se comunica com o motor C++ — incluindo spawn, argumentos CLI, lifecycle e limitações atuais.

## Conceitos-chave
- **Comunicação unidirecional**: Electron → Motor via `child_process.spawn()` com CLI args
- **Sem IPC bidirecional**: Não há socket, pipe estruturado ou D-Bus entre UI e motor
- **Stderr capturado**: Em debug mode, stdout/stderr do motor são pipeados para logs da UI
- **Kill por pgrep**: Para parar um wallpaper, a UI usa `pkill -9 -f "makaicode.*--screen-root.*NOME"` — matching textual nos argumentos
- **Detached + unref**: O motor roda em processo independente; a UI não espera ele terminar

## Como funciona

### Fluxo de Aplicar Wallpaper
```
UI (Renderer)
  → tRPC mutation setWallpaper
    → WallpaperService.apply()
      → WallpaperRunner.applyWallpaper()
        → wallpaperArgBuilder.buildArgs(options)  # monta CLI args
          → hostSpawn(MAKAI_BINARY, args)          # spawna motor
            → state.register(screens, proc)         # registra PID
              → invalidationService.emit()          # notifica UI
```

### Argumentos CLI (wallpaper-args.ts)
| Arg | Origem | Exemplo |
|---|---|---|
| `--scene-path` | `options.backgroundId` | `--scene-path /path/to/wallpaper` |
| `--silent` | `options.silent` | flag |
| `--volume` | overrides ou options | `--volume 80` |
| `--noautomute` | `options.noAutomute` | flag |
| `--no-audio-processing` | overrides ou options | flag |
| `--fps` | `options.fps` | `--fps 60` |
| `--disable-mouse` | overrides ou options | flag |
| `--disable-parallax` | overrides ou options | flag |
| `--disable-particles` | overrides ou options | flag |
| `--no-fullscreen-pause` | `options.noFullscreenPause` | flag |
| `--scaling` | overrides ou options | `--scaling fill` |
| `--assets-dir` | settingsService | `--assets-dir /path/to/assets` |
| `--set-property` | customProperties | `--set-property rate=2.0` |
| `--screen-root` | screen name | `--screen-root HDMI-1` |
| `--screen-geometry` | windowed mode | `--screen-geometry 0,0,1920,1080` |

### Motor Args (ApplicationContext.cpp)
O motor usa argparse para parsear os argumentos:
```
makai-wallpaperengine [--scene-path PATH] [--screen-root NOME] [--window XxYxWxH]
  [--screen-span A,B] [--scaling MODO] [--clamp MODO]
  [--volume N] [--silent] [--fps N] [--noautomute]
  [--disable-mouse] [--disable-parallax] [--disable-particles]
  [--no-audio-processing] [--no-fullscreen-pause] [--no-fullscreen-pause-only-when-active]
  [--fullscreen-pause-ignore-ids A,B]
  [--set-property NOME=VALOR] [--list-properties] [--dump-structure]
  [--assets-dir PATH] [--screenshot [--screenshot-delay N] [--screenshot-output PATH]]
  [--wayland-layer background|bottom|top|overlay]
  [--bg BG_ID] [--engine-version]
```

### Process Lifecycle
1. **Spawn**: `hostSpawn(MAKAI_BINARY, args, { detached: true, stdio: [...] })`
2. **Monitor**: `proc.once('exit')` → cleanup screen state, notificar playlist
3. **Detached**: `proc.unref()` — UI não espera o processo
4. **Kill**: `pkill -9 -f "makaicode.*--screen-root.*${screen}"`
5. **Compat**: `compatibilityService.monitorProcess()` — analisa saída precoce e marca wallpaper como incompatível

### List-Properties (--list-properties)
1. UI chama `wallpaperService.apply({ kind: 'wallpaper', options: { backgroundId, windowed: 'emit-flag' } })`
2. Motor executa com `--list-properties` + `--scene-path`
3. Motor parseia project.json, imprime propiedades no stdout e sai (exit 0)
4. UI captura stdout do processo e parseia como JSON
5. Motor encerra imediatamente (não abre janela)

## Ideias reutilizáveis para MakaiCode
- **hostSpawn abstraction**: `host.ts` abstrai Flatpak-spawn — permite rodar dentro ou fora de Flatpak sem mudar código
- **Arg builder separado**: `wallpaper-args.ts` isola a lógica de montagem de CLI args, testável independentemente
- **State manager**: Mantém mapa screen→PID para kill seletivo
- **Grace period**: `exitedEarly()` espera 100ms após spawn para detectar crash de init — evita registrar wallpaper que falhou

## O que NÃO se aplica
- **IPC bidirecional**: Não há comunicação motor→UI em tempo real (fps, status de áudio, etc.). Seria necessário socket ou D-Bus para isso
- **Hot-reload**: Motor não suporta reload via sinal — precisa matar e respawnar
- **stdin**: Não há envio de comandos para o motor via stdin — só argumentos iniciais
- **CEF subprocess**: A UI não gerencia os subprocessos CEF (`--type=zygote`, `--type=utility`) — o motor gerencia internamente

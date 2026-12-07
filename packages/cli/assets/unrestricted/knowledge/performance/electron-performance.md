# Performance no Electron

## Objetivo
Evitar que a UI Electron fique lenta ou trava. O main process é single-thread (Node.js), o renderer process roda Chromium — cada um tem seus gargalos específicos.

## Conceitos-chave
- **GPU desabilitado**: `app.commandLine.appendSwitch('disable-gpu')` no main process — desativa aceleração GPU, causa UI travada
- **Context Bridge Overhead**: passar objetos grandes via `contextBridge.exposeInMainWorld` serializa com structured clone — objetos pesados (~1MB+) causam pausas
- **IPC síncrono**: `ipcRenderer.sendSync()` bloqueia o renderer até o main responder — NUNCA use em hot path
- **WebPreferences**: `nodeIntegration: false` + `contextIsolation: true` é seguro, mas `sandbox: true` desabilita Node no renderer
- **Memory Leak**: listeners de IPC não removidos (`ipcMain.on` sem `removeListener` no cleanup)
- **Heavy require**: `require('alguma-biblioteca-grande')` no topo do main process aumenta startup time

## Como funciona
1. GPU Acceleration: Electron usa Chromium GPU process — se desabilitado, o renderer cai para software rendering (CPU). Animações CSS que rodam a 60fps com GPU caem para 10-15fps
2. Context Bridge: objetos expostos ao renderer via `contextBridge.exposeInMainWorld` são clonados — arrays grandes viram `Transferable` se usar `MessagePort`
3. IPC: `ipcRenderer.invoke()` (assíncrono) vs `ipcRenderer.send()` (fire-and-forget) — `invoke` espera resposta, `send` não
4. Tela cheia / Wallpaper: se o renderer renderiza wallpapers, cada quadro envolve IPC + composição — manter framerate baixo (15-30fps) para não sobrecarregar

## Ideias reutilizáveis para MakaiCode
- Verificar `grep disable-gpu main/` no MakaiCode UI (já encontramos isso como erro crítico)
- Usar `ipcRenderer.invoke` (nunca `sendSync`) para comunicação wallpaper↔main
- Remover listeners com `ipcMain.removeHandler` no cleanup de módulos
- Lazy `require()` para módulos pesados (ex: `import('fluent-ffmpeg')` só quando for usar)
- Monitorar `win.webContents.getProcessMemoryInfo()` para detectar vazamento

## O que NÃO se aplica
- Performance de rede não é culpa do Electron — é latência de servidor
- Electron não é feito para renderização 3D pesada (use wgpu/Vulkan separado como subprocesso)
- CSS `will-change: transform` acelera GPU no Chromium mas não resolve bottleneck de IPC

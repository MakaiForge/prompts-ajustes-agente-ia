# MakaiCode Forge — Container Runtime (MakaiCode Time)

## Objetivo
Documentar o MakaiCode Time, o motor de containerização que substitui o Steam Runtime (pressure-vessel + _v2-entry-point + steamrt4) no MakaiCode Forge. Isola qualquer Proton/Wine em container Bubblewrap com GPU, display e áudio.

## Conceitos-chave
- **bwrap (Bubblewrap)**: Ferramenta de namespace isolation do systemd/Linux. Usa Linux namespaces para criar ambientes isolados (mount, PID, net, user, IPC, cgroup).
- **steamrt4**: Steam Runtime 4 — bibliotecas de runtime consistentes entre distros (libc, libstdc++, libgcc, ld-linux).
- **pressure-vessel**: Wrapper bwrap do Steam que configura runtime, injecta bibliotecas e lança o jogo.
- **_v2-entry-point**: Script de entry point do Steam Runtime que prepara o ambiente antes de executar o jogo.
- **GPU Provider Mounts**: Bind mounts de `/dev/nvidia*`, `/dev/dri/*`, `/usr/lib64/libnvidia*`, `/usr/lib64/libvulkan*` para o container.
- **Display mount**: Bind dos sockets X11 (`/tmp/.X11-unix`) ou Wayland (`$XDG_RUNTIME_DIR/wayland-*`) para o container.
- **Audio mount**: Bind do PipeWire/Pulse socket do host para o container.

## Como funciona

### Estrutura do container
```
┌──────────────────────────────────────┐
│              bwrap container         │
│  ┌────────────────────────────────┐ │
│  │  steamrt4 (runtime libs)      │ │
│  │  /lib → libc, libstdc++, ...  │ │
│  ├────────────────────────────────┤ │
│  │  Host overlays                 │ │
│  │  /usr/lib64 → libnvidia, ...   │ │
│  │  /dev/dri, /dev/nvidia* → GPU  │ │
│  │  /tmp/.X11-unix → Display       │ │
│  │  $XDG_RUNTIME_DIR → Audio       │ │
│  ├────────────────────────────────┤ │
│  │  Proton/Wine (fork qualquer)   │ │
│  │  prefix → ~/.steam/.../prefixo  │ │
│  │  jogo → /path/to/game.exe      │ │
│  └────────────────────────────────┘ │
│  --unshare-all                      │
│  --dev /dev (devtmpfs, sem caps)    │
│  --tmpfs /tmp (isolado)             │
└──────────────────────────────────────┘
```

### Substituição de cada componente Steam
| Componente Steam | MakaiCode Forge | Arquivo |
|---|---|---|
| `pressure-vessel` (bwrap wrapper) | `bwrap` direto + `--dev /dev` + `--unshare-all` | `container.py:build_bwrap_cmd()` |
| `_v2-entry-point` (runtime setup) | `_find_runtime_root()` + `--ro-bind /rt/lib /lib` | `container.py:193-227` |
| `steamrt4` (runtime libs) | Mesmo steamrt4, baixado por `core.py` | `STEAM_RUNTIME_DIR` |
| GPU injection (NVIDIA/AMD/Intel) | `gpu_bind_mounts()` + `--dev-bind /dev/nvidia*` | `container.py:118-134, 211-217` |
| Audio (PipeWire/Pulse) | `display_mounts()` → bind `$XDG_RUNTIME_DIR` | `container.py:139-170` |
| Display (X11/Wayland) | `display_mounts()` → bind sockets | `container.py:139-170` |
| D-Bus | `--ro-bind /run/dbus` | `container.py:167-168` |
| Proton selection | `proton-tools` catalog (20+ forks) | `tools/proton-tools/main/services/tools.ts` |
| Per-game config | `core/Games/` handlers + games_registry.py | — |

### Comando bwrap típico
```bash
bwrap \
  --unshare-all \
  --dev /dev \
  --tmpfs /tmp \
  --ro-bind /rt/lib /lib \
  --ro-bind /dev/nvidia0 /dev/nvidia0 \
  --ro-bind /dev/nvidia1 /dev/nvidia1 \
  --ro-bind /dev/dri /dev/dri \
  --tmpfs /tmp/.X11-unix \
  --bind /tmp/.X11-unix /tmp/.X11-unix \
  --ro-bind /run/dbus /run/dbus \
  --bind "$XDG_RUNTIME_DIR/pipewire-0" "$XDG_RUNTIME_DIR/pipewire-0" \
  --dir "$HOME/.steam/root/compatibilitytools.d" \
  /usr/bin/wine prefix/game.exe
```

### Teste realizado
- **Jogo**: How to Raise a Happy NEET (NW.js/Chromium)
- **Proton**: CachyOS-11.0-100
- **Runtime**: `steamrt4_platform_4.0.20260714.251823`
- **Resultados**: GPU ✅ (18% utilização), OpenGL ✅, D3D ✅ (WineD3D), VKD3D ✅, Áudio ✅ (PipeWire), Display ✅ (X11 + Wayland), Namespace ✅ isolado

## Ideias reutilizáveis para MakaiCode
- O padrão de containerização bwrap com GPU passthrough pode ser usado para isolar workloads gráficas de qualquer tipo, não apenas jogos
- A arquitetura de overlays (runtime libs do host vs do container) é um padrão aplicável a qualquer sistema que precisa de compatibilidade entre versões de bibliotecas
- O sistema de bind mounts para display e áudio pode servir de referência para o MakaiCode Wallpaper Engine quando precisar acessar displays do host isoladamente

## O que NÃO se aplica
- Renderização wgpu/Vulkan do MakaiCode Wallpaper Engine — MakaiCode Forge não faz renderização própria
- Protocolos Wayland/X11 como tema — MakaiCode Forge apenas expõe os sockets do host para o container
- Sistema operacional Windows — container é Linux-only (bwrap)
- Gerenciamento de janela — MakaiCode Forge não gerencia janelas no compositor do host
# MakaiCode Forge — Game Launcher

## Objetivo
Documentação do MakaiCode Forge, um launcher de jogos inspirado no Lantris + Proton Plus, com arquitetura Electron + Python RPC, catálogo de ~12 200 jogos, container runtime próprio (MakaiCode Time) e suporte a emuladores.

## O que é
MakaiCode Forge é um launcher de jogos para Linux (e potencialmente macOS) que combina:
- Catálogo de jogos com busca, filtros e categorias (Steam, GOG, Epic, jogos locais, emuladores)
- Gestão de biblioteca (instalar, jogar, parar, remover, favoritos)
- Motor de containerização (MakaiCode Time) que substitui o Steam Runtime / pressure-vessel
- Catálogo de Proton Tools com 20+ forks de Proton
- Motor de emuladores (RetroArch/libretro, 31 definições, 8 categorias de plataforma)
- API de instalação modular (classificação + extração de instaladores de jogos)
- Integração com torrents (qBittorrent via RPC STDIO/JSON-RPC)
- Deploy de mods (FOMOD XML parser, symlinks, plugins, ini)

## Arquitetura

### Camada TypeScript (Electron Main Process)
- 130+ IPC handlers em `src/main/events/`
- Serviços: `forger-api.ts`, `makai-api.ts`, `protonforge-api.ts`, `qbittorrent.ts`, `steam.ts`, `ludusavi.ts`, `python-rpc.ts`
- Serviços de jogo: `compatibility-tools.ts`, `delete-game.ts`, `game-log-manager.ts`
- Persistência: SQLite via `services/db/sqlite-store.ts`

### Camada Python (Backend RPC)
- `server.py` — 53+ métodos RPC
- Módulos core: `core.game_install.py`, `core.play.py`, `core.detection.py`, `core.deploy.py`, `core.engine.*`
- `makai_time/` — runtime container com bwrap, GPU, display, áudio

### Camada React (Renderer)
- 18 páginas (rotas): home, catalogue, library, games, game-details, game-launcher, downloads, settings, profile, emulators, theme-editor, etc.
- UI com React + TanStack Router + Redux (11 slices, 22 hooks, 30+ componentes compartilhados)

### Camada de Container (MakaiCode Time)
- Substitui pressure-vessel + _v2-entry-point + steamrt4
- Usa bwrap com `--unshare-all` (mount, PID, net, IPC, user, cgroup)
- Overlays de GPU (NVIDIA/AMD/Intel), display (X11/Wayland sockets), áudio (PipeWire)
- Proton/Wine qualquer fork rodando dentro do container isolado

## Localização
- Repositório: `$HOME/Documentos/z_makai/Makai_forge/`
- Docs: `$HOME/Documentos/z_makai/Makai_forge/docs/` (79 arquivos .md)
- Fonte: `src/` (Electron TypeScript) + `app/` (Python)

## Documentação no Knowledge Base
- `projects/makai-forge/architecture.md` — visão detalhada da arquitetura
- `projects/makai-forge/container-runtime.md` — MakaiCode Time container runtime
- `projects/makai-forge/steam-integration.md` — integração Steam (Proton, catálogo)
- `projects/makai-forge/emulators.md` — motor de emuladores
- `projects/makai-forge/installer-api.md` — API de instalação de jogos
- `projects/makai-forge/mod-deployment.md` — deploy de mods
- `projects/makai-forge/game-launching.md` — fluxo de lançamento de jogos
- `projects/makai-forge/site-themes.md` — sistema de temas (site2, editor web, formato .makaitheme)

## Ferramentas
- ComfyUI, Forge, ControlNet — veja `ai-tools/`
- Proton Tools — catálogo integrado no launcher
- qBittorrent — cliente torrent via RPC

## Key Commands
```bash
# MakaiCode Forge (launcher)
cd $HOME/Documentos/z_makai/Makai_forge
npm run dev
npm run build
```

## Dependências do Projeto
- Electron 39 + Vite + TypeScript
- React + Redux + tRPC
- Python 3.10 venv (provisionado via bootstrap)
- bwrap (Bubblewrap) para containerização
- Proton/Wine forks para compatibilidade de jogos
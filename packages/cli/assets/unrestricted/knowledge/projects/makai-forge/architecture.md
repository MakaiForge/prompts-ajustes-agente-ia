# MakaiCode Forge — Arquitetura Completa

## Objetivo
Documentar a arquitetura de quatro camadas do MakaiCode Forge: Electron (TypeScript renderer), Electron Main (TypeScript), Python RPC (backend), e Container (bwrap). Entender como cada camada se comunica e quais responsabilidades tem.

## Conceitos-chave
- **Electron Renderer**: React + TanStack Router + Redux (11 slices). Interface do usuário. Responsável por renderizar páginas, gerenciar estado local, chamar IPC para o main process.
- **Electron Main**: 130+ IPC handlers em `src/main/events/`. Orquestra operações do sistema de arquivos, downloads, launch de jogos, detecção Steam, gerenciamento de library.
- **Python RPC Server**: `server.py` com 53+ métodos. Cérebro do aplicativo — catálogo de jogos (SQLite 12 200 JSONs), recomendação de Proton (matched.json), descoberta de jogos Steam, gestão de prefixos Wine.
- **MakaiCode Time (Container)**: Substitui Steam Runtime/pressure-vessel. Isola Proton/Wine em container bwrap com GPU, display e áudio do host.
- **Bridge IPC**: Comunicação JSON-lines via stdin/stdout entre Electron Main e Python server.

## Como funciona

### Fluxo de comunicação entre camadas
```
Renderer (React)
  │ MakaiRPC.call(method, args) — tRPC-like IPC
  ▼
Main Process (TypeScript)
  │ IPC events + direct function calls
  ▼
Python server.py (via bridge)
  │ JSON-lines stdin/stdout
  ▼
MakaiCode Time container (bwrap)
  │
  ▼
Jogo executando (Proton/Wine dentro do container)
```

### Decisão de onde implementar uma feature
- Mods (deploy/extração/plugins) → TypeScript (main process)
- Detecção Steam/Proton (VDF/appmanifest) → TypeScript + steam_finder.py (bridge)
- Recomendação de Proton (matched.json) → Python (server.py)
- Catálogo de jogos/busca (SQLite) → Python (via bridge)
- DLLs, winetricks, launch args → Python API ou TS (mod-proton.ts)
- UI/estado/eventos → TypeScript (renderer React)

### Estrutura de diretórios do `app/`
```
app/
├── _main/                       ← Main process (Electron Node.js)
│   ├── bootstrap/               ← Setup venv, resources, splash
│   ├── container/               ← MakaiCode Time container engine
│   ├── emulators/               ← 31 emulators engine
│   ├── installer-api/           ← Game installer extraction
│   │   ├── Games/               ← Games aba (196 linhas index.tsx)
│   │   ├── classification-*.md  ← Classificador de instaladores
│   │   └── extraction-*.md      ← Extração de arquivos
│   ├── rpc/                     ← Python RPC server bridge
│   ├── torrent-rpc/             ← qBittorrent bridge (STDIO JSON-RPC)
│   └── ...
├── _resources/                  ← Binaries (Chrome, 7zzs, qBittorrent, umu-run)
├── _assets/                     ← UI assets (ícones, backgrounds)
├── _data/                       ← SQLite DBs, catálogos JSON
├── _shared/                     ← React components, hooks, contexts, Redux slices
└── ... (Catalogo, Home, Library, Settings, Profile, Downloads)
```

### Catálogo de jogos
- ~12 200 JSONs em `app/_data/games-data/`
- Categorias: Steam, GOG, Epic, Custom, PS1-PS3, Nintendo, Xbox, Arcade, DOS
- Busca com paginação, filtros (categoria, preço, etc.)

### ProtonTools catalog
- 20+ forks de Proton (CachyOS, Proton-GE, Luxtorpeda, Nobara, etc.)
- `proton-tools` detecta Proton installations em `~/.steam/root/compatibilitytools.d/`
- Seleção de Proton por compatibilidade (matched.json)

## Ideias reutilizáveis para MakaiCode
- Padrão de bridge IPC Python↔TypeScript via JSON-lines pode ser usado para o motor MakaiCode se precisar de backend Python
- Container bwrap com GPU passthrough (MakaiCode Time) pode servir como referência para isolamento de workloads gráficas
- Catálogo de jogos com SQLite + JSON pode ser adaptado para catalogar wallpapers ou assets
- Sistema de mods com FOMOD XML parser e symlink deploy pode ser útil para asset management do MakaiCode

## O que NÃO se aplica
- Renderização wgpu/Vulkan — MakaiCode Forge não tem renderer gráfico próprio; delega jogos ao Proton/Wine
- Protocolos Wayland/X11 específicos — MakaiCode Forge usa as camadas do host sem protocolos próprios
- Shader preprocessing — completamente separado do MakaiCode Wallpaper Engine
- Runtime Rust do MakaiCode — MakaiCode Forge é Electron + Python, não Rust
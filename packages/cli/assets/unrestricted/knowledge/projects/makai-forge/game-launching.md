# MakaiCode Forge — Game Launching

## Objetivo
Documentar o fluxo completo de lançamento de jogos no MakaiCode Forge: desde o clique em "Play" até o jogo rodando dentro do container MakaiCode Time, com Proton/Wine, e o overlay de launch com progresso e logs.

## Conceitos-chave
- **Launch Flow**: Sequência de eventos que ocorrem quando o usuário clica em Play para um jogo.
- **umu-run**: Script de compatibilidade da Steam Runtime para jogos Linux que usa Proton (via ProtonDB matched.json).
- **Wine Prefix**: Diretório contendo o ambiente Wine (registry, drive_c, system32, etc.) para um jogo específico.
- **Launch Args**: Argumentos de linha de comando passados ao jogo, configuráveis per-game.
- **Game Log Manager**: Captura e exibe stdout/stderr do processo do jogo em tempo real.
- **Game Launcher Overlay**: Página React que mostra progresso de lançamento e logs ao vivo.

## Como funciona

### Fluxo de lançamento passo a passo
```
1. User clica "Play" no jogo na Library/Games
    │
    ▼
2. Renderer (React) → IPC: launch-game(gameId)
    │
    ▼
3. Main Process (TS): launch-game.ts
    ├─ Busca config do jogo no SQLite (GameConfig, 77 campos)
    ├─ Resolve Proton version (do catálogo ou matched.json)
    ├─ Verifica se prefixo Wine existe → cria se não
    ├─ Configura variáveis de ambiente (SteamCompatTool, WinePrefix, etc.)
    ├─ Resolve executable path (exe selecionado ou .exe padrão)
    │
    ▼
4. Main Process → Python bridge: cmd_play(gameId, config)
    │
    ▼
5. Python server.py → core.play.py
    ├─ Prepara container bwrap (MakaiCode Time)
    ├─ Monta GPU overlays, display sockets, audio
    ├─ Define Proton/Wine environment
    ├─ Executa: umu-run ou wine prefix/game.exe
    │
    ▼
6. Processo roda dentro do container
    │
    ▼
7. Main Process captura stdout/stderr → GameLogManager
    │
    ▼
8. Renderer atualiza overlay de launch (progress bar, log stream)
    │
    ▼
9. Jogo fecha → Main Process detecta exit code
    ├─ Exit code 0 → sucesso
    ├─ Exit code != 0 → erro (coleta crash logs)
    └─ Registra session no SQLite (duration, success, crash)
```

### Variáveis de ambiente do lançamento
| Variável | Fonte | Descrição |
|---|---|---|
| `WINEPREFIX` | GameConfig.prefix | Diretório do prefixo Wine |
| `WINEESYNC` | Proton config | Habilita sync do Wine |
| `WINEFSYNC` | Proton config | Habilita fsync do Wine |
| `DXVK_HUD` | GameConfig.dxvkHud | Enable DXVK HUD overlay |
| `PROTON_NO_ESYNC` | Proton config | Desabilita esync se buggy |
| `PROTON_NO_FSYNC` | Proton config | Desabilita fsync se buggy |
| `STEAM_COMPAT_CLIENT_INSTALL_PATH` | Steam root | Necessário para umu-run |
| `SteamAppId` | App ID do jogo | Para jogos que detectam Steam |
| `SteamGameId` | App ID do jogo | Para jogos que detectam Steam |

### IPC Events de Launch
| Evento | Direção | Descrição |
|---|---|---|
| `launch-game` | Renderer → Main | Inicia lançamento de jogo |
| `stop-game` | Renderer → Main | Parar jogo em execução |
| `hide-game` | Renderer → Main | Minimar para tray (esconder overlay) |
| `game-log` | Main → Renderer | Stream de logs em tempo real |
| `game-exited` | Main → Renderer | Notificação de fim de jogo com exit code |
| `game-status` | Main → Renderer | Status atual do jogo (running, stopped, crashed) |

### Game Config (77 campos)
```typescript
interface GameConfig {
  id: string;
  title: string;
  shop: GameShop; // steam, gog, epic, custom, ps1-ps3, nintendo, xbox, arcade, dos
  executablePath: string; // .exe principal do jogo
  workingDir: string;
  installDirectory: string;
  prefixPath: string; // caminho do prefixo Wine
  protonVersion: string; // versão do Proton selecionada
  protonToolId: string; // ID do Proton tool
  enableEsync: boolean;
  enableFsync: boolean;
  wineDesktop: string; // virtual desktop resolution
  dxvkHud: boolean;
  launchArguments: string; // args customizados
  // ... + 60+ campos
}
```

### Gerenciamento de Processos
- **closeRunner(runnerId)**: SIGTERM primeiro, espera 3s, SIGKILL se necessário
- **isRunnerRunning(runnerId)**: Verifica se o processo do emulador/jogo ainda está ativo
- **killAllRunners()**: Kill de todos os processos de emuladores/jogos (emergência)

## Ideias reutilizáveis para MakaiCode
- O padrão de overlay de launch (progress + log stream) pode ser adaptado para o preview do MakaiCode Engine (render → preview → stop)
- O game config com 77 campos mostra como gerenciar configuração complexa — útil para configurações de shaders
- O sistema de variáveis de ambiente per-jogo pode ser aplicado a shaders que precisam de uniforms específicos
- O log manager que captura stdout/stderr é padrão útil para debugging de rendering

## O que NÃO se aplica
- Formatos de shader WE — game launching não lida com shaders
- Desktop integration — foco no launch, não na integração com DE para janelas de jogos
- Gerenciamento de janela do compositor — MakaiCode Forge delega para o DE/handle
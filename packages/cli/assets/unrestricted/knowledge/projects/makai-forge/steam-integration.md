# MakaiCode Forge — Steam Integration

## Objetivo
Documentar como o MakaiCode Forge integra-se com o Steam para descobrir jogos instalados, detectar Proton, recomendar versões de Proton compatíveis e gerenciar bibliotecas de jogos Steam.

## Conceitos-chave
- **Steam Discovery**: Varredura de bibliotecas Steam via VDF parsing (appmanifest_*.acf files) e registro Steam (registry.vdf).
- **Proton Tools Catalog**: Catálogo de 20+ forks de Proton incluindo Proton-GE, CachyOS, Luxtorpeda, Nobara, Proton-Pd, etc.
- **matched.json**: Arquivo de recomendação de Proton que mapeia jogos a forks de Proton com base em compatibilidade e hardware.
- **ProtonfixService**: Serviço TypeScript que resolve configuração de prefixo Wine, hooks de compatibilidade e variáveis de ambiente.
- **steam_finder.py**: Script Python que encontra instalações Steam no sistema (Steam Root, bibliotecas customizadas).

## Como funciona

### Detecção de jogos Steam
1. `steam_finder.py` encontra Steam Root (`~/.steam/steam/`) e bibliotecas customizadas
2. Lê `appmanifest_*.acf` para listar jogos instalados com AppID, nome, caminho de instalação
3. Usa `registry.vdf` para informações adicionais (nível de achievement, tempo jogado)
4. Retorna lista de jogos Steam como `DiscoveredGame[]` com AppID, nome, executável, prefixo

### Catálogo de Proton Tools
- ProtonTools detecta compat tools em `~/.steam/root/compatibilitytools.d/`
- Cada ferramenta é analisada para identificar tipo (Proton-GE, CachyOS, Luxtorpeda, etc.)
- `proton-tools/main/services/tools.ts` gerencia a instalação e seleção de Proton
- Proton selecionado pode ser definido per-jogo ou globalmente

### Recomendação de Proton
- `recommendation/core.py` (Python) lê `matched.json` para recomendar Proton por jogo
- matching baseado em metadados do jogo (Engine, App ID) e hardware do usuário
- `matched.json` contém pares `{AppID: recommended_proton_fork}`
- Se não houver match no `matched.json`, usa heurística de detecção de engine (Unreal, Unity, Source, etc.)

### IPC Events de Steam
| Evento | Descrição |
|---|---|
| `get-steam-games` | Lista jogos Steam instalados |
| `detect-steam` | Detecta Steam Root e bibliotecas |
| `get-proton-tools` | Lista Proton tools disponíveis |
| `install-proton-tool` | Instala um Proton fork |
| `set-proton-tool` | Define Proton padrão por jogo |
| `get-steam-shortcut` | Cria atalho Steam para jogo |

## Ideias reutilizáveis para MakaiCode
- O padrão de detecção via VDF/parsing de registros pode ser usado para detectar instalações de outros softmetros no sistema
- O catálogo de Proton Tools como sistema de plugins selecionáveis é um padrão aplicável a qualquer sistema de runtime selection
- matched.json pode ser adaptado para um sistema de recomendação de configurações de rendering para o MakaiCode Wallpaper Engine
- O ProtonfixService pattern (configuração de variáveis de ambiente por jogo) pode ser aplicado a configuração de shaders por wallpaper

## O que NÃO se aplica
- Renderização wgpu/Vulkan — Steam integration é sobre detecção e launch, não sobre rendering
- Protocolos de rede Steam (SteamAPI) — MakaiCode Forge não usa a Steam API oficial
- DRM de jogos — não lida com proteção contra cópia
- Atualizações de jogos — não gerencia atualizações automáticas de jogos Steam
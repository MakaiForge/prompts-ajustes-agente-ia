# MakaiCode Forge — Deploy de Mods (Mods)

## Objetivo
Documentar o sistema de deployment de mods do MakaiCode Forge, incluindo FOMOD XML parsing, symlink-based deployment, gestão de plugins e configs INI.

## Conceitos-chave
- **FOMOD (FO Mod)**: Formato de installer XML do Bethesda (Oblivion, Skyrim, Fallout). Estrutura de árvore condicional com componentes opcionais baseados em versão de SKSE, arquivos presentes, variáveis do usuário.
- **Symlink Deploy**: Mods são instalados como symlinks do diretório de mods para o diretório de dados do jogo (prefixo Wine), mantendo o mod acessível para update/remoção.
- **Mod Plugins**: Arquivos .esp/.esl (Skyrim/Elder Scrolls) que são plugins de engine do jogo.
- **INI Files**: Arquivos de configuração de mods (ini, xml, json) que modificam comportamento do jogo.
- **Mod Conflicts**: Detecção de conflitos entre mods que modificam os mesmos arquivos ou records.

## Como funciona

### FOMOD Parser
- `fomod-parser.ts` (TypeScript, main process)
- Parse do XML FOMOD → árvore de componentes com condições
- Condições suportadas: arquivo existente, version compare, variável do usuário, modularidade
- Cada componente pode ter: arquivos, mods, plugins, ini edits, skip language checks

### Symlink Deployment
1. Mod selecionado pelo usuário na UI
2. `ModDeployService.deploy(config)` é chamado via IPC
3. Para cada arquivo/mod no mod:
   - Cria symlink do path do mod → path no prefixo do jogo
   - Se o target já existe, detecta conflito
4. Mod é registrado no SQLite para rastreamento de ativação/desativação

### Sync (Synchronize)
- When a game is updated via Steam, mods that were deployed may break
- `steam_finder.py` + `mod-proton.ts` detectam se jogos foram atualizados
- Mods são automaticamente re-symlinked se o target file structure changed minimally

### Mod Conflict Detection
- `ModConflictService` compara checksums e paths de arquivos de mods ativos
- Se dois mods modificam o mesmo arquivo → conflito reportado
- UI mostra warning com lista de conflitos antes de ativar o mod

### Mod Media & Plugins
- `mod-media.ts` → lista de arquivos do mod (media)
- `mod-plugins.ts` → plugins .esp/.esl e sua ordem de carga
- `mod-ini.ts` → edições INI que modificam INI do jogo

### Fluxo IPC para Mods
```
Renderer (React button → "Deploy Mod")
  │
  ▼
Main Process (IPC handler: deploy-mod)
  │
  ▼
ModDeployService.deploy(config)
  ├─ FomodService.validate(modPath) → mod structure OK?
  ├─ SymlinkManager.createLinks(modFiles, targetDir)
  ├─ ConflictDetector.check(newMod, existingMods)
  ├─ SQLiteStore.registerDeployedMod(gameId, modId, links)
  └─ IPC emit → renderer: mod-deployed | mod-conflict-detected
```

## Ideias reutilizáveis para MakaiCode
- O FOMOD parser é um exemplo de sistema de configuração declarativa com árvore condicional — pode ser adaptado para configuração de shaders ou effects no MakaiCode Wallpaper Engine
- O padrão de symlink deploy (instalar apontando para o original) pode ser usado para ativar/deactivate wallpapers sem copiar arquivos
- O sistema de conflitos por checksum é relevante para detectar quando dois shaders modificam os mesmos passos de renderização

## O que NÃO se aplica
- Renderização de mod assets — MakaiCode Forge deploya mods, não renderiza seus assets
- Formatos de shader — FOMOD e deployment são para jogos Bethesda, não para shaders WE
- Modificação de executáveis do launcher — focus é mods de jogos, não hacks no launcher em si
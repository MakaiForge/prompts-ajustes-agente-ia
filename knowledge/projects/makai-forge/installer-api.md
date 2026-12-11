# MakaiCode Forge — Installer API

## Objetivo
Documentar a API modular de análise e extração de instaladores de jogos. Substitui a lógica espalhada de extração via Wine por um sistema que detecta o tipo do instalador e escolhe o método mais rápido disponível nativamente no Linux, usando Wine apenas como fallback.

## Conceitos-chave
- **Classificação**: Detecção automática do tipo de instalador (archive, SFX/NSIS, InnoSetup, ISO, portable, Wine) via análise de extensão, conteúdo (7z l, innoextract) e heurísticas de tamanho/strings.
- **Extração nativa**: Uso de ferramentas Linux nativas (7z, innoextract, bsdtar) antes de recorrer ao Wine + Proton.
- **Companion Archives**: Arquivos auxiliares embutidos no mesmo diretório que o instalador principal (ex: setup.exe + arquivo .bin enorme).
- **FOMOD**: Formato de installer XML do Bethesda (Skyrim, Fallout) com árvore de componentes condicionais.

## Como funciona

### Fluxo de análise
```
Source (arquivo ou pasta)
    │
    ▼
┌─────────────────────────────┐
│  installer.analyze(path)    │
│  ──────────────────────      │
│  1. Extensão → archive/ISO   │
│  2. Se EXE:                  │
│     a. 7z l (SFX/NSIS?)    │
│     b. innoextract (Inno?)  │
│     c. Tamanho + strings    │
│  3. Scan diretório:         │
│     companions archives     │
│  4. Se pasta → portable     │
└──────────┬──────────────────┘
           │
           ▼
┌─────────────────────────────┐
│  installer.extract(info, opts) │
│  → { success, destDir, candidates, registryNeeded } │
└─────────────────────────────┘
```

### Extracted methods
| Método | Quando usar | Ferramenta |
|---|---|---|
| `archive` | .zip, .rar, .7z puro | `7z x` |
| `sfx-nsis` | EXE contendo 7z archive interno | `7z` dentro do EXE |
| `inno-std` | InnoSetup padrão (.iss) | `innoextract` |
| `exe-companions` | EXE pequeno + huge companion archive | Extrai companions primeiro |
| `portable` | Pasta com executável no root | Cópia direta |
| `iso` | Imagem de disco (.iso, .mdf, .img) | `7z x` ou mount |
| `wine-fallback` | Nenhum método nativo funcionou | Wine + Proton (último caso) |

### Configuração do `GameConfig`
Interface com 77 campos que controla toda a configuração de instalação de um jogo:
- Caminhos (executable, prefix, installDir)
- Proton settings (protonVersion, protonTool)
- Modo de lançamento (wine, proton, native, dosbox)
- Windows version, DLL overrides (directplay, d3dx, xact, xinput)
- Launch flags, args, environment variables
- Cathexy settings, compat layers

### Fluxo completo de instalação
```
1. Análise → classificação do instalador
2. Extração → método nativo mais rápido
3. Criação de prefixo Wine (se necessário)
4. Instalação de DLLs com winetricks (opcional)
5. Registro no catálogo (SQLite)
6. Criação de atalho desktop/steam/steam-remote
7. Notificação de conclusão
```

## Ideias reutilizáveis para MakaiCode
- O padrão de classificação multi-método (extensão → content scan → heuristic) pode ser usado para identificar formatos de shader ou assets no MakaiCode
- O conceito de companion archives se aplica a PKG files do Wallpaper Engine que contêm múltiplos formatos comprimidos
- O sistema de fallback (nativo → Wine) é um padrão de degradação elegante aplicável a qualquer pipeline de processamento

## O que NÃO se aplica
- Extração de shaders WE — o installer API é para jogos, não para .we files
- Renderização — não tem relação com o pipeline de render do MakaiCode
- Gerenciamento de prefixo Wine — foco é instalação de jogos, não configuração de runtime Wine
# SKILLS-SEO.md - integracao do claude-seo no Makai

Importacao das skills de SEO do projeto `AgriciDaniel/claude-seo` (MIT, plugin do Claude
Code) como skills nativas do Makai, portaveis para Linux e Windows.

## O que foi importado
- **26 skills** em `packages/cli/assets/opencode-defaults/skills/seo-*` (`seo` orquestrador,
  `seo-page`, `seo-technical`, `seo-content`, `seo-schema`, `seo-geo`, `seo-local`,
  `seo-ecommerce`, `seo-hreflang`, `seo-sitemap`, `seo-backlinks`, `seo-google`,
  `seo-dataforseo`, `seo-maps`, `seo-images`, `seo-image-gen`, `seo-plan`, `seo-audit`,
  `seo-cluster`, `seo-competitor-pages`, `seo-content-brief`, `seo-drift`, `seo-flow`,
  `seo-programmatic`, `seo-sxo`, `seo-agentic`), com os arquivos de referencia (`references/`,
  `assets/`) que cada uma traz.
- **Runtime Python** em `packages/cli/assets/opencode-defaults/scripts/` (`runtime.py` +
  `claude-seo`) e os 61 scripts de analise (`scripts/*.py`).
- `requirements.txt` (dependencias do runtime).

## O que NAO foi importado (e por que)
- **19 agentes** (`agents/*.md`): usam o formato do Claude Code (`tools: Read, Bash`,
  `model: sonnet`), que nao mapeia 1:1 para os subagentes do Makai.
- **hooks**: dependem de `CLAUDE_PLUGIN_ROOT` e do ciclo de hooks do Claude Code.
- **extensions/**: integracoes opcionais (Ahrefs, DataForSEO, Firecrawl, Matomo...) que exigem
  chaves e instalacao propria; ficam para quando forem necessarias.

## Adaptacoes de portabilidade (sem caminho fixo de maquina)
1. **Caminho do plugin relativo.** Todo `\${CLAUDE_PLUGIN_ROOT}/...` foi reescrito para caminho
   relativo a partir de cada arquivo (ex.: `../../scripts/claude-seo` a partir de
   `skills/seo-page/SKILL.md`). Funciona em qualquer instalacao, usuario e SO; barras normais
   funcionam tambem no Windows.
2. **Frontmatter normalizado.** Apenas `name`, `description`, `license` e `metadata` sao mantidos;
   `user-invocable`, `argument-hint`, `compatibility` (do Claude Code) sao removidos. O `id` da
   skill e o nome do diretorio, como o Makai espera.
3. **Launcher multi-plataforma.** O `claude-seo` original e bash puro. Foram adicionados
   `claude-seo.ps1` e `claude-seo.cmd` (Windows) que procuram um Python suportado (3.11-3.14) e
   chamam o mesmo `runtime.py`; no Linux/macOS continua o launcher bash. O `runtime.py` ja e
   cross-platform (usa `Scripts/python.exe` no Windows).
4. **Ambiente isolado em subdiretorio.** Em instalacao manual o runtime cria `.seo-runtime/.venv`
   (antes espalhava `.venv` e `runtime-state.json` na raiz do diretorio de config).
5. **Instalacao pelo bootstrap.** `scripts/` e `requirements.txt` foram adicionados ao componente
   `opencode-defaults` do `manifest.json`, entao sao instalados em `<CONFIG>/scripts` e
   `<CONFIG>/requirements.txt`. O bootstrap faz `chmod +x` dos scripts em Linux/macOS.

## Verificacao
- 26 skills parseiam pelo parser do proprio Makai (`skill-file.ts`): 0 problemas.
- Runtime: `scripts/claude-seo doctor` -> `Runtime: ready`; `setup` cria o venv isolado;
  scripts reais rodam via launcher (`metadata_template.py`, `parse_html.py` com bs4/lxml).
- Nenhum `CLAUDE_PLUGIN_ROOT` restante nas skills; nenhum caminho absoluto de maquina.

## Uso
1. `cd <CONFIG>` (ex.: `~/.config/makai` ou `%APPDATA%\\makai`).
2. `scripts/claude-seo.cmd setup --skip-browser` (Windows) ou `scripts/claude-seo setup --skip-browser` (Linux).
3. As skills `seo-*` ficam disponiveis na lista de skills da sessao.

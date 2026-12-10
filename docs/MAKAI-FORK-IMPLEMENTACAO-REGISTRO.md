# Makai Fork — Registro de Implementações (GF-GFX + Dev Intelligence + Eng Tools)

Data: 2026-12-10
Autor: agente (sessão local)

## 1) O que foi implementado

### A. GF Graphics Analyzer (`gf-gfx`) — MCP source-only
- Caminho: `packages/cli/assets/mcps/gf-gfx/` (`gf-gfx-mcp.ts`, `server.json`, `README.md`, `scripts/`, `docs/`).
- Objetivo: análise gráfica Grand Fantasia (Gamebryo/NetImmerse) **read-only** (inventário, parsing, validação em lote resiliente, export NIF→OBJ+texturas).
- Tools (9): `gf_gfx_inventory`, `gf_gfx_scan`, `gf_gfx_nif_info`, `gf_gfx_nif_export_obj`, `gf_gfx_nif_deep_batch`, `gf_gfx_smp_info`, `gf_gfx_fsm_info`, `gf_gfx_probe_container`, `gf_gfx_bsg_info`.
- Scripts: `gf_scan.py` (header-only, JSONL incremental, checkpoint retomável, nunca para em erro), `smp_fsm.py`, `inventory.py`, `nif_view.py` (PyFFI→OBJ), `nif_batch_check.py` (deep-parse PyFFI em lote, checkpoint, registra falhas), `bsg_parse.py` (container BSG/BSGBLIB defensivo), `probe_bsg_xmf.py`, `selftest.py`, `gallery.py`, `smoke.py`.
- Portátil: sem paths pessoais hardcoded; usa `GF_GFX_LAB`/`GF_GFX_PYFFI` (env) e args (`<GF_CLIENT_ROOT>`); saída padrão relativa.
- Integrado: 3 mcp-index (defaults/runtime makai/runtime makai_coder), knowledge selector/INDEX/mcp-contextual (distribuído + runtime makai_coder), build.ts + build-node.ts empacotam `assets/mcps`, bootstrap `syncMcps()`, `.gitignore` whitelista `gf-gfx/**`.

### B. Dev Intelligence (`dev-intel`) — MCP source-only
- Caminho: `packages/cli/assets/mcps/dev-intel/` (`dev-intel-mcp.ts`, `server.json`, `README.md`, `scripts/selftest.py`).
- Tools (14): `dev_audit_project`, `dev_repo_map`, `dev_search_code`, `dev_search_symbols`, `dev_diagnostics`, `dev_fix_preview`, `dev_memory_put/get/list/search`, `dev_learning_record/list`, `dev_tool_registry`, `dev_tool_status`.
- Comportamento real: read-only no projeto; escrita só em `$MAKAICODE_DATA_DIR/dev-intel/` (JSONL); diagnósticos rodam ferramentas locais disponíveis (rg/git/ruff/pyright/biome/eslint/tsc/semgrep) com timeout e reportam missing/ok/issues; `dev_fix_preview` só diff (não aplica); learning `confirmed` só com evidência (senão vira `proposed/validated=false`).

### C. Engineering Toolkit (`eng-tools`) — MCP source-only
- Caminho: `packages/cli/assets/mcps/eng-tools/` (`eng-tools-mcp.ts`, `server.json`, `README.md`).
- Tools (5): `eng_tool_registry`, `eng_detect_tools`, `eng_capability_map`, `eng_workflow_templates`, `eng_tool_recommend`.
- Comportamento: registro curado + detecção which/version (read-only), mapa de capacidades/MCPs existentes por categoria (reuso), templates de workflow (web-audit/proton-diagnose/kernel-review/gf-gfx/repo-audit), recomendação tarefa→MCP.

### D. Infra/registro/build/bootstrap (coerência 100% para source-MCP)
- Catálogo: `packages/cli/assets/mcp/catalog.json` (+dev-intel, +eng-tools).
- Índices (3): `packages/cli/assets/opencode-defaults/mcp-index.json`, `runtime/config/makai/mcp-index.json`, `runtime/config/makai_coder/mcp-index.json` (+gf-gfx, +port-tools, +dev-intel, +eng-tools).
- Knowledge (distribuído + runtime makai_coder): `selector.md`, `INDEX.md`, `protocols/mcp-contextual.md`, `protocols/dev-intelligence.md` (regras de uso/evidência/read-only/sem hardcode/seleção contextual).
- AGENTS.md: seção “MCPs integrados (fork) — análise/engenharia” + regras de uso.
- Build: `packages/cli/script/build.ts` empacota `assets/mcps` (com nota NÃO REMOVER) + `--skip-mcps`/assinatura/hardlink; `packages/cli/script/build-node.ts` recebeu paridade (copia `assets/mcps`, hash, `--skip-mcps`).
- Bootstrap: `packages/cli/src/bootstrap.ts` `syncMcps()` copia assets/mcps para DATA/mcps (symlink/hardlink/copy). Sem managedBins/manifest falso para MCPs source-only.
- `.gitignore`: whitelista source/docs de gf-gfx, dev-intel, eng-tools e port-tools(server.json/README); mantém `__pycache__`/binários ignorados.
- `packages/cli/bunfig.toml`: ignora `**/assets/**` nos testes.

## 2) Como foi implementado
- Padrão MCP stdio JSON-RPC (Bun/TS) igual aos MCPs existentes do fork (server.json + *-mcp.ts).
- Source-only (sem binário compilado): distribuído via assets/mcps empacotados no build e sincronizados pelo bootstrap; descoberta por mcp-index/catalog/knowledge.
- Segurança: read-only sobre alvos; escrita limitada a `$MAKAICODE_DATA_DIR/dev-intel/` (dev-intel); gf-gfx nunca modifica cliente original; diagnósticos com timeout; sem comandos destrutivos.
- Portabilidade: paths por arg/env; sem caminho pessoal hardcoded em código/docs distribuídos.

## 3) Provas/testes executados (evidência)
- `GF_GFX_PYFFI=<dir-do-pyffi> python3 packages/cli/assets/mcps/gf-gfx/scripts/selftest.py "<GF_CLIENT_ROOT>"` => `SUMMARY fails=0` (9 PASS).
- gf-gfx smoke extras: scan dds/nif-header, inventory grava JSON, BSG real+vazio sem crash, deep-batch NIF ruim registra falha sem crash, port-tools relink erro vira `isError=true`.
- `python3 packages/cli/assets/mcps/dev-intel/scripts/selftest.py` => `SUMMARY fails=0` (6 PASS). Smoke JSON-RPC: 14 tools; memory put/get ok; learning confirmed+evidence => confirmed/validated=true; confirmed sem evidência => proposed/validated=false; fix_preview diff `applied=false`.
- eng-tools smoke JSON-RPC: 5 tools; recommend(proton/steam), workflow web-audit, capability_map, detect rg/git/bun=installed (rc=0).
- `bun build` (dev-intel, eng-tools) OK. `python3 -m py_compile` scripts gf-gfx OK. JSONs validados.
- `bunx tsc --noEmit -p packages/cli/tsconfig.json` => EXIT 0.
- Validação formato GF (header-only, JSONL+checkpoint): SMP 217/217, FSM 120/120, DDS 55493/55493, NIF/KF/KFM 13517/13517.

## 4) Links / fontes usadas (nenhum omitido)

### Usados/validados nesta implementação
- Detect It Easy (DIE): https://github.com/horsicq/Detect-It-Easy
- PyFFI (NIF): https://github.com/niftools/pyffi
- NifSkope: https://github.com/niftools/nifskope
- Noesis (download usado): https://www.richwhitehouse.com/filemirror/noesisv4474.zip (página: https://www.richwhitehouse.com/noesis/)
- apitrace: https://github.com/apitrace/apitrace
- RenderDoc: https://renderdoc.org/ (fonte: https://github.com/baldurk/renderdoc)
- Ghidra: https://github.com/NationalSecurityAgency/ghidra
- ripgrep: https://github.com/BurntSushi/ripgrep
- Git: https://git-scm.com/
- Model Context Protocol (MCP): https://modelcontextprotocol.io/

### Referenciados no spec / catálogo de engenharia (para fases seguintes; não instalados automaticamente)
- tree-sitter: https://github.com/tree-sitter/tree-sitter
- ruff: https://github.com/astral-sh/ruff
- pyright: https://github.com/microsoft/pyright
- ESLint: https://github.com/eslint/eslint
- Biome: https://github.com/biomejs/biome
- Semgrep: https://github.com/semgrep/semgrep
- ast-grep: https://github.com/ast-grep/ast-grep
- Semgrep MCP: https://github.com/semgrep/mcp
- MCP TS SDK: https://github.com/modelcontextprotocol/typescript-sdk
- Difftastic: https://github.com/Wilfred/difftastic
- OpenTelemetry: https://github.com/open-telemetry/opentelemetry
- Polylint: https://github.com/polylint/polylint
- btop: https://github.com/aristocratos/btop
- Glances: https://github.com/nicolargo/glances
- nvtop: https://github.com/Syllo/nvtop
- kmon: https://github.com/orhun/kmon
- bpftrace: https://github.com/iovisor/bpftrace
- drgn: https://github.com/osandov/drgn
- CachyOS PKGBUILDs: https://github.com/CachyOS/Cachyos-pkgbuilds
- Kernel Index: https://github.com/tamnd/kernel-index
- Linux kernel: https://github.com/torvalds/linux
- Kernel docs: https://www.kernel.org/doc/html/latest/
- Proton: https://github.com/ValveSoftware/Proton
- GE-Proton: https://github.com/GloriousEggroll/proton-ge-custom
- UMU Launcher: https://github.com/Open-Wine-Components/umu-launcher
- Protontricks: https://github.com/Matoking/protontricks
- ProtonUp-Qt: https://github.com/DavidoTek/ProtonUp-Qt
- Steam Runtime: https://github.com/ValveSoftware/steam-runtime
- MangoHud: https://github.com/flightlessmango/MangoHud
- DXVK: https://github.com/doitsujin/dxvk
- VKD3D-Proton: https://github.com/HansKristian-Work/vkd3d-proton
- Gamescope: https://github.com/ValveSoftware/gamescope
- pyguitest: https://github.com/ctrondlp/pyguitest
- dogtail: https://gitlab.com/dogtail/dogtail
- game-on-linux: https://github.com/nath1as/game-on-linux
- PyAutoGUI: https://github.com/asweigart/pyautogui
- KWin scripting: https://develop.kde.org/docs/plasma/kwin/
- Playwright: https://github.com/microsoft/playwright
- Browser Use: https://github.com/browser-use/browser-use
- Lighthouse: https://github.com/GoogleChrome/lighthouse
- axe-core: https://github.com/dequelabs/axe-core
- Puppeteer: https://github.com/puppeteer/puppeteer
- Langfuse: https://github.com/langfuse/langfuse
- Promptfoo: https://github.com/promptfoo/promptfoo
- Agenta: https://github.com/agenta-ai/agenta
- DeepEval: https://github.com/confident-ai/deepeval
- Arize Phoenix: https://github.com/Arize-ai/phoenix
- ComfyUI: https://github.com/comfyanonymous/ComfyUI
- llama.cpp: https://github.com/ggml-org/llama.cpp
- Ollama: https://github.com/ollama/ollama
- Open WebUI: https://github.com/open-webui/open-webui
- ONNX Runtime: https://github.com/microsoft/onnxruntime
- Archiso: https://github.com/archlinux/archiso
- Calamares: https://github.com/calamares/calamares
- mkosi: https://github.com/systemd/mkosi

## 5) Como vai funcionar daqui pra frente
- MCP source-only novo: colocar em `packages/cli/assets/mcps/<id>/` (server.json + mcp .ts + README + scripts/tests), whitelistar no `.gitignore`, registrar em `catalog.json` + 3 `mcp-index.json` + knowledge (selector/INDEX/mcp-contextual) + (se binário) manifest/managedBins — **não** para source-only.
- Build: `build.ts`/`build-node.ts` empacotam `assets/mcps`; bootstrap `syncMcps()` instala em `DATA/mcps`.
- Uso: `eng_tool_recommend`/capability map escolhe MCPs; ativar só o necessário (mcp_focus/keep []); diagnósticos/fixes só com evidência; learning só com evidência; sem hardcode de paths; sem modificar cliente original.
- Lacunas honestas: UI dedicada/OTEL/indexação AST completa/auto-fix apply+test+branch automático/integrações pesadas (ComfyUI/Langfuse/etc.) ficam para fases incrementais (reuso dos MCPs existentes).

## 6) Arquivos principais alterados/criados
- Criados: `packages/cli/assets/mcps/gf-gfx/**`, `packages/cli/assets/mcps/dev-intel/**`, `packages/cli/assets/mcps/eng-tools/**`, `docs/GF-GRAPHICS-ANALYZER.md`, `docs/MAKAI-DEV-INTELLIGENCE.md`, `runtime/config/makai_coder/knowledge/protocols/dev-intelligence.md` (+ espelho distribuído).
- Alterados: `.gitignore`, `packages/cli/bunfig.toml`, `packages/cli/script/build.ts`, `packages/cli/script/build-node.ts`, `packages/cli/src/bootstrap.ts` (nota/sem entrada falsa), `packages/cli/assets/mcp/catalog.json`, 3x `mcp-index.json`, knowledge selector/INDEX/mcp-contextual (distribuído+runtime makai_coder), `AGENTS.md`, `packages/cli/assets/mcps/port-tools/server.json+README` (e ajuste isError no `port-tools-mcp.ts` local).

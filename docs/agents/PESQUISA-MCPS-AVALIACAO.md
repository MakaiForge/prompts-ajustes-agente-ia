# Pesquisa, MCPs e lacunas (avaliacao)

## Procedimento de pesquisa (o que eu uso quando voce pede "busca X")
Ordem com degradacao segura:
1. `websearch` (nativo) -> lista {title, url, content}.
2. `metasearch` (4get, nativo) -> agregado DDG/Google/Brave com fallback entre instancias; {title, url, snippet} + pageToken.
3. `http` / `webfetch` -> abrir a URL (JSON, API, pagina).
4. `html` (extractLinks/extractText) -> links/texto limpos.
5. `download` -> baixar o arquivo achado (UA de navegador, limite, detecta Cloudflare).
6. `computer` / chrome-devtools (quando ativo) -> sites com JS/Cloudflare: navegador real, clicar, esperar, pegar URL da rede.

Retorno ao usuario: resumo com achados (titulo, link, trecho), o que foi verificado de fato, o que falhou e por que, e o link direto quando nao der para baixar.

## MCPs configuradas (23) - area, uso e estado
Estado padrao: todas `off` (0 tools, ~0 tokens) e sao ativadas sob demanda com `mcp_focus`/`mcp_activate`; desativadas com `mcp_deactivate` ao terminar. A coluna Estado mostra quando vale ativar.

| MCP | Area | Uso | Estado / quando ativar |
|---|---|---|---|
| aleph | projetos grandes | contexto recursivo, busca de codigo sem inflar o prompt | off; projetos grandes, investigacoes longas |
| computer | desktop/navegador | mouse, teclado, screenshot, janelas ja abertas | off; precisa do desktop ou navegador aberto |
| demo | (placeholder) | exemplo de MCP | off; nao usar em trabalho real |
| electron-tools | Electron | status, Forge (start/package/make), CDP, evaluate JS | off; desenvolver/empacotar/debugar app Electron |
| forge-tools | Makai Forge | status, doctor, dev, build, check, DBs, RPC Python, logs | off; trabalhar no app Makai Forge |
| fork-tools | fork | Ghidra scripts, ImHex patterns, plugins, ollama | off; assets do fork (Ghidra/ImHex/plugin) |
| gdb | engenharia/reverso | sessoes, breakpoints, step, memoria, threads | off; debugar programa, crash, breakpoint |
| gf-tools | GrandFantasia | stores, NPCs, itens, .pck/.nif/.fsm, mapas, alquimia | off; 20 tools quando ativa; pedido cita GrandFantasia/Server_Dokers |
| ghidra | engenharia/reverso | funcoes, classes, strings, decompilacao, renomear | off; Ghidra GUI com programa aberto |
| gsd | projetos longos | comandos, fases, estado .planning | off; conduzir projeto por fases |
| linux | sistema | processos, systemd, rede, disco, logs, diagnostico | off; inspecionar servicos, portas, logs, saude |
| makai-forger-download | downloads | probe de URL, velocidade, torrent, hash, backends | off; diagnosticar download |
| makai-forger-proton | jogos | forks/releases do Proton e recomendacao por jogo | off; escolher versao do Proton |
| makai-forger-system | hardware | specs CPU/GPU/RAM, compatibilidade de jogo | off; checar requisitos de hardware |
| makaicode-tools | build | versao e informacoes do binario | off; duvida sobre o build/versao do MakaiCode |
| opencode2api | gateway | modelo providers | off; trabalhar no gateway de providers |
| rea | engenharia/reverso | 240 tools: binarios, pacotes, firmware, browser/runtime, artefatos | off; 240 tools quando ativa; RE de binario/pacote/firmware |
| system-tools | sistema | CPU, memoria, disco, rede, processos | off; recursos da maquina e processos |
| traducao | GrandFantasia | traducao do Makai.dll (C, Python, .ini Big5, TSV) | off; traduzir/verificar strings do Makai.dll |
| web-tools | web/pesquisa | 4get, DeepInfra web (CDP), Playwright, screenshots, console, rede, E2E | off; 8 tools quando ativa; pesquisa web, automacao, E2E, screenshot |
| wine-tools | jogos Windows | Wine/Proton/umu: detectar, prefixes, exec, ProtonTricks, Winetricks | off; rodar/diagnosticar app Windows no Linux |
| code-quality | correcao de codigo / CI | ESLint via MCP: lint de arquivos, violacoes de regra para o agente corrigir | off; Node >=20; 1 tool (`lint-files`) |
| web-dev | criacao de sites / web dev | Lighthouse via MCP: auditoria de performance, acessibilidade, boas praticas e SEO de uma URL | off; Node >=22 + Chrome; tools `run_audit`, `get_performance_score` |

Total: 23 MCPs (22 reais + placeholder `demo`).

## Lacunas - STATUS
- **Correcao de codigo / CI**: RESOLVIDA com `code-quality` (ESLint MCP, pacote `@eslint/mcp`, vendorizado em `assets/mcps/code-quality`).
- **Criacao de sites / web dev**: RESOLVIDA com `web-dev` (Lighthouse MCP, pacote `lighthouse-mcp`, vendorizado em `assets/mcps/web-dev`). O `web-tools` continua cobrindo Playwright/E2E.

Ambos sao `mcp-bundle` no manifesto, entram em `catalog.json`, `mcp-index.json`, `inventory.json` e no `writeManagedMcpConfig` do `bootstrap.ts` (paths simbolicos via `{env:MAKAICODE_DATA_DIR}`). No primeiro boot o bundle e copiado para `<DATA>/mcps/<id>` e o wrapper `bin/` acha o Node do sistema (`MAKAICODE_NODE` ou `node` no PATH). Dependencias vem embutidas (sem npx/rede em runtime).

## Como usar
Ativar sob demanda: `mcp_focus` / `mcp_activate` com o id `code-quality` ou `web-dev`; desativar com `mcp_deactivate` ao terminar.

## Requisitos
- `code-quality`: Node >= 20.19 (o ESLint roda no Node do sistema).
- `web-dev`: Node >= 22.19 + Chrome/Chromium (Lighthouse precisa de Chrome; `CHROME_PATH` se nao estiver no padrao).

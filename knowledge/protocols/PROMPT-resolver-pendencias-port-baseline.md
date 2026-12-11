# Prompt: resolver pendências port/baseline

Use quando a tarefa for "baseline CLI / rea-mcp / port / relink". Aplique resiliência (tool-resilience.md) e MCP contextual (mcp-contextual.md) em toda chamada.

## Já feito (não refazer)
- AnyPS5 runtime 100% (relinker, nid_patcher, prx embutidos).
- port-tools endurecido (existência + sinal → erro legível; `--sce-module-path`).
- Testes MCP núcleo 111 pass; temas TUI 60 pass; `psx_recomp_generate` exit=0.

## A) Baseline CLI preso no rea-mcp
- Sintoma: `bun test` do pacote CLI fica preso; testes de `assets/mcps/rea-mcp` são escritos para vitest (`vi.hoisted`, `vi.advanceTimersByTimeAsync`) e quebram sob bun test.
- Ação: excluir `assets/mcps/**` da descoberta do bun test do pacote CLI (bunfig/test config ou ignorar o diretório).
- Critério de aceite: baseline termina com exit legível, sem hang; mostrar comando + saída.

## B) Relink real (só com ELF guest do operador)
- Requer um ELF guest x86-64 de PS4/PS5 (com `sce_module/*.prx`).
- Se não existir no ambiente: BLOQUEADO só neste item; peça o caminho do ELF e continue o resto.
- Comando: `port_relink({ input: "<elf>", output: "<saida>" })` (usa o prx embutido).

## C) Resiliência em cada chamada
- timeout em comando longo; em background quando >~10s;
- se a tool não responder: erro legível + fallback, sem parar.

## Encerramento
Declare CONCLUÍDO | BLOQUEADO | INCOMPLETO com evidência (comandos, exit codes, arquivos).
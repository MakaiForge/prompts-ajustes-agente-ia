# MCP contextual

MCPs não são fixos: o conjunto ativo depende do contexto da conversa e é decisão do agente.

## Regras
- Antes de alterar/instalar/atualizar MCP: snapshot verificável + plano de rollback em `protocols/mcp-backup-rollback.md` (fonte vs. gerado, segredos, restauração).
- Ative pelo contexto, não por garantia: carregue o mínimo útil e desative o resto (`keep: []`).
- Não carregue todos os MCPs "por segurança": cada servidor custa contexto e pode falhar.
- Antes de usar um MCP: confirme que o binário/path existe (`mcp_status` ou `ls` do command). Binário ausente = ative outro ou use fallback.
- Toda chamada de MCP segue `tool-resilience.md`: timeout, estados, fallback e erro legível.
- Se o MCP falhar (TIMEOUT/ERROR/MUTE): registre `[tool:<mcp>] → fallback`, tente outro MCP (`mcp_suggest`) ou a via nativa (shell/file), e continue.
- Ao recompilar/recompactar a conversa: avalie o conjunto ativo e escolha manter | atualizar | retirar cada MCP conforme o novo resumo.

## Exemplos de seleção
| Contexto | MCPs úteis |
|---|---|
| port / ELF / PS1-PS5 / recomp | `port-tools`, `rea`, `ghidra`, `gdb` |
| cliente GF / NIF / DDS / SMP / FSM / viewer / remaster gráfico | `gf-gfx`, `grandfantasia`, `fork-tools` |
| TUI / tema / painel / kitty | tools de tema (painel), `fork-tools` |
| GrandFantasia / .ini / collection | `gf-tools` |
| engineering toolkit / tool registry / capability map / workflow template / qual MCP usar | `eng-tools` |
| code intelligence / repo map / diagnostico / memoria do projeto / learning | `dev-intel` |
| só documentação / texto | `file` + `shell` (sem MCP) |
| sistema/processos/logs | `linux` (read-only) |
| browser / web | `computer`, `web-tools` |
| wine / proton / jogo no Linux | `wine-tools`, `makai-forger-proton` |

## Sinais para retirar um MCP
- 2 falhas seguidas no mesmo MCP → desative (`keep: []`) e registre o motivo.
- Tarefa mudou de domínio → reavaliar com `mcp_focus`.
- Orçamento de contexto apertado → manter só o essencial.

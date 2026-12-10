# Resiliência de ferramentas (contrato global)

Nenhuma ferramenta pode fazer o trabalho parar. Falha de tool é evento normal: trata, registra e continua.

## Timeout
- Toda chamada de tool tem timeout: padrão 8-15s; máximo 30s para operações interativas.
- Operação que pode passar de ~10s (build, teste, download, varredura) roda em background com log e o turno continua: `background: true` no shell ou `background_start`.
- Ao iniciar job background, capture e informe ID/log/status real. Ao receber `<background-result ...>` (evento real), retome automaticamente e decida próximo passo.
- Timeout NUNCA é motivo para standby: ao expirar, cai no fallback.

## Estados de uma chamada
| Estado | Significado | Ação |
|---|---|---|
| OK | saiu com sucesso | seguir |
| PARTIAL | saiu com saída incompleta/truncada | usar o que tem; pedir só o que falta |
| TIMEOUT | estourou o tempo | fallback imediato |
| ERROR | exit != 0 ou exceção | ler o erro real e corrigir o comando |
| MUTE | sem resposta/sem saída/sem sinal | **conta como falha** |

MUTE (a tool não respondeu nem falhou) é falha, não sucesso silencioso.

## Fallback em cadeia (obrigatório)
Para cada tarefa, liste mentalmente alternativas e desça a cadeia:
1. tool/MCP nativo (`execute`, mcp_interface)
2. tool equivalente de outro MCP (`mcp_suggest` / `mcp_focus` para ativar)
3. shell direto (`tools.shell`: grep, sed, python, binário do fork)
4. leitura de arquivo / log já em disco
5. subagente com contexto novo

Proibido ficar em standby esperando uma tool. Se a cadeia toda falhar, ainda entregue o parcial salvo.

## Erro legível obrigatório
Nunca engolir falha. Reporte causas concretas:
- `binario ausente: <path>`
- `encerrado por sinal SIGKILL (timeout?)`
- `exit=1: <primeira linha do stderr>`
- `timeout apos Ns`

## Formato de log
`[tool:<nome>] <ESTADO> → fallback:<proximo> | status:continuando`
Exemplo: `[tool:psx_recomp_generate] TIMEOUT → fallback:shell direto | status:continuando`
Em background: `[job:<id>] rodando: <comando>` ao iniciar e `[job:<id>] CONCLUÍDO exit=<n>` ao terminar.

## Mínimo de 3 abordagens
Antes de declarar BLOQUEADO (exceto por política), tente 3 abordagens distintas e registre comando, saída e por que falhou.

## Encerramento de turno
Sempre termine com um estado explícito + evidência:
- **CONCLUÍDO** — critério atingido (arquivos, comandos, exit codes).
- **BLOQUEADO** — motivo, tentativas e o pedido mínimo para destravar; entrega parcial salva.
- **INCOMPLETO** — onde parou, próximo passo exato (comando/arquivo/linha), como retomar.

# Background Jobs (Makai) — Protocolo

## Objetivo
Executar operações demoradas sem bloquear a conversa, com estado real, logs e continuação automática.

## Regras (obrigatórias)
1. Operações demoradas (build, install, testes longos, download grande, scan pesado, pack, servidores/watchers) devem rodar em background (`shell` com `background:true` ou `background_start`).
2. Antes/depois de iniciar, informe o job real retornado pelo runtime (ID, comando, log/outputPath, status RUNNING). Não finja execução.
3. Continue tarefas independentes enquanto o job roda. Não faça polling manual em loop; use `background_status/background_output/background_wait` só quando precisar decidir algo.
4. Quando chegar `<background-result ...>` (evento real do Job Manager), retome o fluxo automaticamente: leia resultado, verifique exit/erro, decida próximo passo.
5. Se erro/cancelado: investigue log/output real e corrija/Reporte com evidência. Se sucesso: continue a tarefa original.
6. Não declare concluído sem confirmação do job (status/exit code/output).
7. Não abandone job sem informar ID/status/log.
8. Distingua RUNNING vs COMPLETED/ERROR/CANCELLED.

## Ferramentas
- `background_start`: inicia comando shell em background (job real).
- `background_list`: lista jobs reais da sessão (descendentes por padrão).
- `background_status`: status real por ID.
- `background_output`: lê output incremental por cursor.
- `background_wait`: espera conclusão (com timeout).
- `background_cancel`: cancela job da sessão.
- `background_cleanup`: limpa registros concluídos da sessão.
- `shell` (background:true): caminho nativo equivalente para comando shell.

## Continuação automática (runtime)
- Conclusão/erro/cancelamento de job shell emite notificação sintética `<background-result ...>` e acorda a sessão (resume), sem nova mensagem do usuário.
- O agente deve reagir ao resultado real; evitar loops/duplicação (não reiniciar mesmo job sem motivo).

## Limites / notas
- Sem PTY/write interativo nesta entrega (`background_write` não implementado).
- Não criar gerenciador paralelo; usar Job/Shell existente.
- Isolamento: só operar jobs acessíveis pela sessão atual/descendentes.

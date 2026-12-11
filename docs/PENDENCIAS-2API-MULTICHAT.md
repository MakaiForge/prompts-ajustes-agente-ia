# Pendências — 2API / Multi-chat / Alta disponibilidade (Makai)

Status: **ABERTO** (não concluído). Registrar e continuar nas próximas builds/testes.

## Já aplicado (base real)
- `packages/cli/src/opencode2api.ts`: `ensureOpenCode2ApiForChat()` deixou de reiniciar/matar gateway a cada chat aberto (causa concreta de queda de stream/chat ao abrir outro chat). Reinício forçado só explícito (`forceRestart`).
- Diagnóstico/recuperação real: `diagnoseOpenCode2Api()` e `ensureOpenCode2ApiHealthy({restartOnFail})`.
- CLI: `makai opencode2api diagnose` e `makai opencode2api recover` (JSON).
- Comandos slash: `/2api-status`, `/2api-restart`, `/2api-health`, `/2api-recover` (`runtime/config/makai_coder/commands/` + assets/manifest).
- Electron/app: popup toast em `session.execution.failed` com motivo + tentativa automática de `opencode2api recover` (cooldown 45s); diagnose na abertura e auto-recuperação se gateway parado. IPC desktop: `AppOpenCode2ApiDiagnose/Recover`.
- Preservado: config 2API não remove campos existentes (anonymous/zen_keys/go_keys/proxies/cooldown/webui etc.); auto-stop do gateway no fechamento do Makai.

## Pendente (fazer/testar nas próximas builds)
### Multi-chat / sessões (prioridade máxima)
- [ ] Reproduzir bug real de “só 1 chat funciona / erro/limite ao abrir outro” no estado atual (desktop + terminal). Coletar log/eventos.
- [ ] Auditoria de isolamento por sessão no app: confirmar que stream, AbortController, listeners, store e sidebar não compartilham estado entre chats.
- [x] Garantir IDs de sessão únicos por conversa (sem colisão mesmo com prompt inicial igual). Validar envio consistente de `x-opencode-session-id`/`x-session-affinity` em todo fluxo.
  - Verificado em 2026-12-11: `packages/core/src/session/model-request.ts` envia `x-opencode-session-id = session.id` (único) e `x-session-affinity`/`X-Session-Id`/`x-opencode-session = SessionAffinity.get(session)` (pai/fork/ID) em toda requisição de modelo. Teste `bun test test/session-title.test.ts -t "generates a title"` (core) confirma os headers e o `promptCacheKey`. O gateway também preserva IDs `ses_` oficiais; a afinidade por conteúdo só é usada quando não há header explícito.
- [ ] Teste E2E: 2 chats em streaming simultâneo + trocar abas + histórico íntegro.
- [ ] Teste E2E: 5 conversas simultâneas (respeitando limites upstream), cancelar 1 sem afetar outras.

### 2API / recovery / Success Rate (real)
- [ ] Painel/diagnóstico real no app (não mock): estado gateway, porta, auth, models, anon/zen/go, erros recentes, latência/primeiro token/stream.
- [ ] Separar métricas: HTTP success, completed generation, streaming success, upstream attempt success, anon/auth lane success.
- [ ] Detectar/classificar falhas específicas: gateway indisponível, conexão interrompida, modelo indisponível, proxy indisponível, timeout, SSE incompleto; mostrar causa no popup.
- [ ] Recovery seguro: retry só antes de stream ao cliente; sem repetir tool side-effects; sem reiniciar resposta do zero após conteúdo enviado.
- [ ] Expor comandos/ações no chat/UI (com confirmação quando perigoso): `/2api status/diagnose/stats/logs/errors/models/routes/keys/sessions/reload/restart/reconnect/test/test-model`, `/sessions refresh/diagnose/active/cancel` (mapear para comandos/API reais existentes; não shell arbitrário).
- [ ] Integrar TUI/CMD com o mesmo diagnóstico/recovery (mensagem clara + comando de recover).
- [ ] Normalizar `tool_result.output` (string ou array de blocos válidos) na montagem do request 2API (`internal/protocol/content.go`, `internal/protocol/request.go`) — evita 400 `input/N/output: must be string|array|anyOf`; ver `BUGS-AGENTE-LOOP-TOOLREPAIR-2026-12-11.md`.

### Build/validação
- [ ] Rebuild Windows CLI+desktop após mudanças de diagnose/recover/popup.
- [ ] Smoke test Linux terminal (`makai opencode2api diagnose/recover`, abrir 2 chats).
- [ ] Smoke test Windows CMD (mesmos comandos).
- [ ] Smoke test desktop Linux/Windows (popup + auto-restart 2API ao derrubar gateway).
- [ ] Atualizar relatório Build Lab/release com evidências de testes.

## Como validar rápido
1. `makai opencode2api diagnose`
2. `makai opencode2api recover`
3. Abrir chat A, enviar prompt longo em streaming; abrir chat B e enviar outro prompt; alternar A/B.
4. Derrubar gateway 2API durante resposta e confirmar popup + tentativa de restart + mensagem final.

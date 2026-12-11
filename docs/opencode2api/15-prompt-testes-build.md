# 15. Prompt de testes pós-build (operador)

Use este roteiro depois de buildar o fork. Ele cobre a FASE 11 do prompt original, adaptado às
portas do fork: **API `http://127.0.0.1:9090/v1`**, **admin/WebUI `http://127.0.0.1:9091`**.
Não rode nada contra a instalação de produção do 2API. O backup está em `backups/` (conteúdo
sensível fora do Git).

Salve todas as evidências em `docs/opencode2api/evidencias/<AAAAMMDD-HHMM>/` (saídas de comando,
logs, screenshots, request IDs).

## 0. Preparação

```bash
# no fork, com o build já feito
makai opencode2api status
makai opencode2api diagnose
makai 2api admin snapshot --json > evidencias/snapshot-inicial.json
```

Confirme: binário encontrado, versão, `listen=127.0.0.1:9090`, `webui=127.0.0.1:9091`, healthz 200.

## 1. Inicialização (Cenário 1)

1. Instalar/detectar o binário; conferir versão e integridade do arquivo.
2. Criar config sem apagar campos existentes (rode 2x e compare `config.json`).
3. Iniciar processo; conferir PID e supervisor.
4. `curl -fsS http://127.0.0.1:9090/healthz`.
5. `curl -fsS http://127.0.0.1:9090/v1/models -H "Authorization: Bearer <server_key>"`.

Esperado: sem segunda instância; config preservada; healthz OK; `/v1/models` responde.

## 2. Admin API (Fase 4)

```bash
makai 2api admin login --password '<senha>'
makai 2api admin config
makai 2api admin monitor
makai 2api admin logs --limit 50
makai 2api admin keys
makai 2api admin rotation
makai 2api admin quotas
```

Verifique:

- `GET /api/auth/session` (estado) e `POST /api/auth/logout`.
- CSRF: mutação sem `X-CSRF-Token`/`Origin` deve dar 403.
- Sessão inválida (401) deve refazer login uma vez.
- `PUT /api/config` com IDs mascarados de uma leitura recente preserva segredos; ID desconhecido é recusado.
- `POST /api/config/reveal` só com senha; nunca devolve OAuth.
- `GET /api/debug/models`, `POST /api/debug/inference` (avise: consome quota real e aparece nas métricas).
- SSE `GET /api/logs/stream`: `Last-Event-ID`, retomada com `after`, evento `gap`, reconexão, sessão expirada.
- Nenhuma senha/cookie/CSRF deve aparecer no Renderer (DevTools → Network/localStorage).

## 3. UI Electron (Fase 5)

Em Configurações → gateway, confira com dados reais:

- Overview: estado, versão, plataforma/arch, portas, uptime, requests, tokens, taxa de sucesso,
  P95, requisições ativas, streams, recursos, proxies, WARP.
- Activity: requisições recentes com modelo, protocolo, horário, duração, resultado, HTTP, request ID,
  rota, tentativas upstream, estado do stream; filtros por modelo/status/período.
- Logs: streaming SSE (não polling agressivo).
- Diagnostics: modelos, rotas, fingerprints, proxies/pools, erros de auth/quota/conexão.
- API Keys: criar (mostra uma vez), habilitar/desabilitar, excluir; não confundir server/zen/go.
- Models/Quotas: catálogo, free/pago, limites, % restante, reset, tier — sem estimar quando ausente.
- Rotation: ordem, atual, tentativas, falhas, cooldown, fallback.
- Proxies/WARP: tipo, estado, cooldown, saídas, pool, IPv4/IPv6, erros.
- Configuration: campos reais por categoria; preserva campos não editados.
- Account: troca de senha sem expor senha no Renderer.

## 4. Sessões e presença (Fase 6)

Monte 3 chats: A aberto/ocioso, B fechado/executando ferramenta, C aberto/streaming.

Esperado: A pode ficar ocioso; B e C continuam; nenhum temporizador interrompe execução.
Confirme no diagnóstico: presença ≠ execução; estados de execução reais (executando, aguardando
ferramenta/permissão/resposta, streaming, compaction, background, ocioso, concluído, erro).

## 5. Ociosidade e retomada (Cenário 3)

1. Abrir conversa e enviar mensagem.
2. Aguardar o temporizador (padrão 3 min).
3. Confirmar estado ocioso (sem tráfego ao gateway, sessão intacta).
4. Enviar nova mensagem; confirmar reativação e continuidade do histórico.
5. Repetir com 2+ conversas simultâneas.

Confirme: nenhum heartbeat artificial em `/v1`; contadores de requests/tokens não sobem por ociosidade.

## 6. Afinidade e headers (Fase 8 / Cenário 2)

Suba um servidor de captura local (OpenAI-compatible) e aponte um provider de teste para ele,
gravando método, caminho, headers e corpo.

Casos a capturar e conferir:

- Conversa original.
- Segunda mensagem da mesma conversa.
- Retomada após ociosidade.
- Segunda conversa independente.
- Sessão filha (deve referenciar o pai, sem usar o ID do pai como identidade própria).
- Compaction.
- Reconexão após falha.

Confirme a presença e o valor de `x-opencode-session-id`, `x-session-affinity`, `X-Session-Id`,
`x-opencode-session` e `session_id`/corpo, e que conversas diferentes não colidem.

## 7. Múltiplos chats (Cenário 2)

Teste 1, 5, 10 e, se os recursos permitirem, 30 chats simultâneos. Cada um mantém ID e afinidade;
requisições de um chat não se misturam com outro.

## 8. Streaming (Cenário 5)

Resposta normal, stream longo, cancelamento pelo usuário, queda de conexão, reconexão, erro depois do
HTTP 200, falha upstream antes do primeiro evento. Não pode haver resposta duplicada após conteúdo já
entregue.

## 9. Quota e retry (Cenário 6)

Claude Agent com limite de plano; `resetsAt` presente; quota sem horário; 429; 403; falha de proxy;
falha de conexão; limite recuperado após o reset. Verifique o comportamento tipado do #69369
(`QuotaExceeded` + `retryAfterMs`, sem retry indevido).

## 10. Proxies e WARP (Cenário 7)

Proxy estático, rotativo, WARP on/off, saída IPv4/IPv6 quando disponível, falha de saída, cooldown,
fallback, requisições simultâneas. Só declare troca de IP com evidência do caminho de saída.

## 11. Background e recuperação (Cenários 4 e 8)

- Tarefa longa → trocar aba → fechar visualização → aguardar timer → execução continua → reabrir e
  recuperar estado.
- Reiniciar Makai; reiniciar 2API; recuperar auth admin; retomar conversas; conferir persistência,
  logs e rollback.

## 12. Matriz de evidência

Para cada cenário registre: comando/ação, saída, request ID, log relevante, resultado (pass/fail) e
observações. Não marque concluído sem saída reproduzível. Anexe ao final um resumo com contagem de
pass/fail e o diff de `config.json` antes/depois.

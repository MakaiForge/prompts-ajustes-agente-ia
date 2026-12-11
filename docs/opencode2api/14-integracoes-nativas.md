# 14. Integrações nativas: admin API, presença e limites Claude (fork Makai)

Estado em 2026-12-11. Trabalho feito **somente no fork** (`ui-audit-fixes`), sem buildar e sem
rodar testes destrutivos. O upstream OpenCode2API **não** foi reescrito; o fork passou a falar com a
API administrativa real que já existe (`/api/*` no listener WebUI, 9091).

## 1. Correções de base

- **Portas**: a página de gateway em Settings consultava `127.0.0.1:8080`/`8081` (portas do 2API
  standalone). No fork a API é `9090` e a WebUI/admin é `9091`. Defaults corrigidos em
  `packages/app/src/settings/gateway/access.tsx`.

## 2. Cliente da admin API — `packages/cli/src/opencode2api-admin.ts` (novo)

Cliente nativo usado pela CLI e pelo processo principal do Electron. O Renderer nunca vê cookie,
CSRF ou senha.

- Lê a base de `connection.json` (`webui`) e o usuário/senha de `config.json`/`connection.json`.
- `POST /api/auth/login` guarda o cookie de sessão + `csrf_token`; toda escrita envia
  `X-CSRF-Token` e um `Origin` igual ao host da base (exigência do upstream).
- A sessão é cacheada em `<serviceDir>/admin-session.json` com `chmod 0600` (sem senha) só para
  evitar re-login; em `401/403` a sessão é descartada e o login é refeito.
- Senha nunca é gravada pelo cliente; pode vir de `--password`, de `MAKAICODE_OPENCODE2API_ADMIN_PASSWORD`
  ou dos arquivos `0600` já existentes. Se o gateway já hasheou a senha e ela não é conhecida, a CLI
  orienta `makai opencode2api password --set <senha>`.
- Funções de leitura: `adminLogin`, `adminLogout`, `adminConfig`, `adminMonitor`, `adminLogs`,
  `adminQuotas`, `adminRotation`, `adminKeys`, `adminAvailability`, `adminReload`, `adminProxyCheck`,
  `adminSnapshot`.
- Funções de escrita (todas via `send`, com CSRF/cookie/Origin): `adminPutConfig({update})` (PUT
  completo preservando IDs mascarados), `adminReveal({revealPassword})`, `adminAccount` (derruba a
  própria sessão), `adminKeysCreate/Update/Delete`, `adminRotationSave/Select`,
  `adminModelsProbe/Restore/Manual`, `adminOAuthStatus/Start/Poll/Cancel/Disconnect`.
- `adminSnapshot` agrega config/monitor/rotação/cotas/chaves/disponibilidade/logs e aplica uma
  **redação defensiva** (campo com nome de senha/token/secret/chave vira `••••••`) antes de sair para a UI.
- Erros do upstream (`{"error":{"code","message"}}`) viram `AdminError` com `code`/`status`.

## 3. CLI — `makai 2api admin`

- Spec em `packages/cli/src/commands/commands.ts` (`opencode2api` ganhou alias `2api`).
- Handler: `packages/cli/src/commands/handlers/opencode2api/admin.ts`.
- Leitura: `snapshot` (padrão), `login`, `logout`, `config`, `monitor`, `logs` (`--after/--limit`),
  `quotas`, `rotation`, `keys`, `models`, `reload`, `proxy-check` (`--url`).
- Escrita: `config-set --file`, `reveal --reveal-password`, `account --current-password/--new-password`
  (ou `--file`), `keys-create --name [--value]`, `keys-update --id [--name] [--enabled true|false]`,
  `keys-delete --id`, `rotation-set --file`, `rotation-select --group --model`,
  `models-probe`, `models-restore --model`, `models-manual --model --manual true|false`,
  `oauth-status/start/poll/cancel/disconnect --plan zen|go` (start zen exige `--acknowledge-payg`).
- Corpos JSON em `config-set`/`rotation-set`/`account` vêm de `--file <path>` (ou `-` para stdin).
- `--json` imprime o objeto cru (já mascarado). Registrado no mapa de handlers em
  `packages/cli/src/index.ts`.

## 4. Electron (processo principal)

- `packages/desktop/src/main/service/desktop-cli.ts`: `run(args, env?)` agora aceita ambiente extra,
  para passar a senha por env (nunca em argv).
- IPC novo `AppOpenCode2ApiAdmin` (`shared/ipc-rpc/app.ts`, handler em
  `main/ipc-handlers/app.ts`): executa `opencode2api admin --json`, injeta
  `MAKAICODE_OPENCODE2API_ADMIN_PASSWORD` quando a UI fornece senha, devolve JSON. O payload
  inclui `id/name/value/enabled/group/model/plan/manual/acknowledgePayg/organizationID`, então a UI
  consegue criar/ativar/excluir chaves, trocar modelo de rotação, sondar modelos e operar OAuth sem
  tocar em cookie/CSRF.
- `AppOpenCode2ApiCredentials` **não devolve mais a senha** ao Renderer.
- `AppOpenCode2ApiSnapshot` (leitura direta de `config.json`/log) agora **redige** chaves/segredos
  do config e padrões `sk-…`/`makai-…`/`Bearer …` no log antes de cruzar o IPC.
- Tipos: `renderer/api-types.ts` e `renderer/api.ts` declaram `openCode2ApiAdmin`.

## 5. UI de Settings — `packages/app/src/settings/gateway/access.tsx`

- Painel "Admin do gateway": atualizar, recarregar config, contagens server/zen/go/proxies,
  métricas do monitor, config efetiva mascarada, cotas por modelo e logs recentes.
- Gestão nativa: criar chave (mostra a chave uma única vez), ativar/desativar, excluir; trocar o
  modelo atual de cada grupo de rotação (`sota`/`sweet`); sondar modelos. Tudo via
  `platform.openCode2ApiAdmin`, com a sessão admin só no processo principal.
- Senha do WebUI só é pedida quando o login falha (sessão expirada/senha desconhecida) e fica em um
  input `password`; é enviada ao main, não é persistida no Renderer.
- Removida a exibição de senha (mesmo mascarada) na seção de login.

## 6. Presença e ociosidade — `packages/cli/src/opencode2api-presence.ts` (novo)

- `PresenceRegistry` mantém, por conversa (`sessionID`), o instante do último toque local.
- Janela padrão **3 min** (`OPENCODE2API_IDLE_MS`, ajustável por `MAKAICODE_OPENCODE2API_IDLE_MS`).
- `touch/isActive/remaining/lastSeenAt/forget/sweep/active`, mais `onExpire` (avisa quem assina sem I/O).
- `PresenceSweeper`: `setInterval` real (unref'd, padrão 30 s, `MAKAICODE_OPENCODE2API_SWEEP_MS`)
  com `start/stop/tick/running`; acionado por `ensureOpenCode2ApiForChat`. O estado aparece em
  `diagnoseOpenCode2Api().presence`.
- Regras respeitadas: **sem tráfego artificial** ao gateway (nenhum heartbeat), expirar **não**
  encerra/apaga sessão e **não** interrompe execução; é só um relógio local.
- Integração: `ensureOpenCode2ApiForChat({ sessionID })` toca a presença; `makai run` passa
  `--session` quando presente. `ensureOpenCode2ApiForChat` continua **sem** reiniciar gateway saudável.

## 7. Porte do upstream #69369 (v2.5.1) — limites de plano do Claude Agent

Plano Claude esgotado chegava como erro de provedor desconhecido, com o reset só no texto. Agora vem
tipado como cota, carregando o tempo até o reset, e **não** é retentado.

- `packages/core/src/plugin/provider/claude-agent/language-model/claude-agent-error.ts`:
  `Failure` ganhou `retryAfterMs?`, calculado de `rejected.resetsAt` quando `limited`.
- `.../language-model/convert-claude-stream.ts`: quando `error.limited`, emite
  `AIError` com `QuotaExceededError({ message, retryAfterMs })` em vez do erro genérico.
- `packages/core/test/plugin/provider/claude-agent/language-model/error.test.ts`: novo teste
  (plano esgotado → `reason._tag === "QuotaExceeded"`, reset coerente, sem janela → `undefined`) e
  o caso 429-sem-janela passou a exigir `not.toBeInstanceOf(AIError)`.
- Diferença mantida no fork: o texto do reset continua em ISO (`toISOString`), que os testes de
  contas já esperavam.

## 8. Verificação executada

| Verificação | Comando | Resultado |
|---|---|---|
| Sintaxe dos módulos novos/alterados | `bun build --external '*'` | OK |
| Testes de presença + sweeper | `bun test test/opencode2api-presence.test.ts` (em `packages/cli`) | **7 pass, 0 fail** |
| Testes do cliente admin (fetch stub) | `bun test test/opencode2api-admin.test.ts` (em `packages/cli`) | **5 pass, 0 fail** |
| Teste do porte #69369 | `bun test test/plugin/provider/claude-agent/language-model/error.test.ts` (em `packages/core`) | **5 pass, 0 fail** |
| Headers de sessão/afinidade por conversa | `bun test test/session-title.test.ts -t "generates a title"` (em `packages/core`) | **2 pass, 0 fail** (`x-opencode-session-id` = ID único; `x-session-affinity`/`X-Session-Id`/`x-opencode-session` consistentes) |
| Typecheck da CLI | `bun run typecheck` (em `packages/cli`) | **exit 0** |
| Typecheck do app | `bun run typecheck` (em `packages/app`) | arquivos alterados limpos; **2 erros pré-existentes** em `shell/makai-onboarding.tsx` (`doctor` não usado) e `shell/notifications/notification.tsx` (variante `"warning"`), arquivos **não tocados** |
| Typecheck do desktop | `bun run typecheck` (em `packages/desktop`) | `AppOpenCode2ApiAdmin` tipado e limpo; restam **6 erros pré-existentes** em arquivos não alterados (`api.ts:97`, `platform/index.ts:40-42`, além dos 2 do app) |
| Typecheck do core | `bun run typecheck` (em `packages/core`) | **exit 0** |

## 9. Não verificado (requer build/execução do usuário)

- Chamadas reais à admin API nas portas 9090/9091 (login/cookie/CSRF, snapshot, reload, logs).
- UI e2e do painel no Electron e o fluxo de senha sob sessão expirada.
- Teste do porte #69369 contra o SDK real (só teste unitário foi escrito/rodado).
- WARP/pool, rotação e cotas em produção — sem tráfego fictício foi gerado.

## 10. Backup e rollback

O snapshot do 2API em uso (chaves incluídas) está em
[`backups/INDEX.md`](backups/INDEX.md), com restauração em [`backups/RESTORE.md`](backups/RESTORE.md).
Nada deste trabalho altera o binário/config do 2API em execução; o rollback do código é
`git checkout -- <arquivos>` no fork.

## 11. Pendências reais

- Multi-chat/alta disponibilidade continua em `docs/PENDENCIAS-2API-MULTICHAT.md`.
- O relógio de ociosidade já roda em timer real (`PresenceSweeper`, 30 s, unref) e cobre
  `makai run --session` e o caminho de chat da CLI. O toque por conversa no TUI depende do
  `sessionID`, que só nasce no servidor; ligar o mesmo registro aos eventos de execução do servidor
  é o próximo passo (não bloqueia o timer nem o gerenciamento admin).
- `config-set` envia PUT completo: o corpo deve vir de um `config` recém-lido (com os IDs `{id}` das
  chaves/proxies) para preservar segredos não editados; IDs desconhecidos são recusados pelo upstream.
- OAuth (zen/go) e `config-set`/`account` são expostos pela CLI; a UI nativa cobre chaves, rotação,
  disponibilidade, reload e o painel de leitura.

## 12. Registro de conclusão (2026-12-11)

Trabalho feito **somente no fork** (`ui-audit-fixes`), sem build do app final e sem testes
destrutivos, conforme a instrução do prompt original (build e teste real ficam com o operador).

**Entregue neste ciclo**
- Cliente da admin API completo (leitura + escrita) e CLI `makai 2api admin` com todos os verbos.
- IPC `AppOpenCode2ApiAdmin` (senha/cookie/CSRF só no processo principal) e painel nativo em Settings
  com criação/ativação/exclusão de chaves, seleção de rotação e sondagem de modelos.
- Registro de presença/ociosidade por conversa (3 min, sem tráfego, sem encerrar sessão/stream) com
  `PresenceSweeper` em timer real (unref).
- Porte tipado do #69369 (quota do Claude Agent com `retryAfterMs`).
- Backup verificável/restaurável do 2API em `backups/` (conteúdo sensível fora do Git).

**Verificado por execução**
- Typecheck: `packages/cli` exit 0; `packages/core` exit 0.
- Testes: presença+admin **12 pass**; erro #69369 **5 pass**; headers de afinidade **2 pass**.
- `bun build --external '*'` dos módulos novos e da UI: OK.

**Não executado (depende de build/ambiente do operador)**
- Build final do app/CLI/desktop e smoke tests; chamadas reais a 9090/9091; e2e Electron/Windows;
  E2E multi-chat (2 e 5 conversas).

**Pendências de código ainda abertas** (ver §11 e `docs/PENDENCIAS-2API-MULTICHAT.md`): servidor de
captura de tráfego real para afinidade; separação de métricas/classificação de falhas; logs por SSE;
superfície de comandos `/2api …`/`/sessions …`; recovery pós-stream com testes.

# 13 - Integração Makai ↔ 2API (bootstrap/setup) - estado real e correções

Registro factual das falhas encontradas em teste local (2026-12-10) e correções aplicadas no fork.
Objetivo: primeiro boot/configuração do Makai preparar o 2API local sem modo anônimo quando há chave upstream.

## Componentes (referência)
- Makai (fork): `packages/cli/src/opencode2api.ts`, `packages/cli/src/bootstrap.ts`, handlers em `packages/cli/src/commands/handlers/{default,bootstrap/run,run,opencode2api/*}`.
- 2API upstream (binário Go jasonxu/opencode2api): `~/.local/share/makai/bin/opencode2api` (nesta máquina v1.5.2/2e938ef). Config: `~/.local/share/makai/opencode2api/config.json`.
- Config do Makai (consumidor): `~/.config/makai/opencode.jsonc` (ou opencode.json). Provider `opencode2api` aponta para o gateway local.

## O que o Makai configura automaticamente (local)
- `server_keys[]` local do gateway: criado por `ensureConfig()` quando ausente (`makai-<random>`). É chave de acesso LOCAL ao gateway (clientes -> 2API). Não é chave upstream.
- `listen`/`webui` padrão do fork: `127.0.0.1:9090` (API) / `127.0.0.1:9091` (WebUI), migra defaults antigos 8080/8081.
- Provider Makai (`opencode2api`) sincronizado com `baseURL http://127.0.0.1:9090/v1` e `apiKey` = primeira `server_key` local (`writeProviderSnippet()` / `writeOpenCode2ApiProviderConfig()`).
- Upstream (Zen/Go/OAuth): NÃO é inventado; precisa ser informado pelo usuário (setup) ou já existir no config.

## O que server_keys são / não são (docs 2API)
Fonte: `docs/opencode2api/projetos/jasonxu-opencode2api/docs/management.md`.
- Gerenciam acesso local ao gateway, separadas das chaves upstream OpenCode.
- Não concedem acesso admin da WebUI.
- Uso é atribuído por chave (requests/tokens), mas **não há quota/permissão por modelo/expiração por server_key**.
- Logo: múltiplas server_keys NÃO aumentam limite upstream (429/cooldown do Zen/Go/IP). Servem para separar clientes/revogação/auditoria local.
- Podem existir várias (`server_keys` é array). Criação/gestão: WebUI/API admin ou config. O 2API não cria server_keys extras automaticamente com o tempo. (Confirmado no teste local: outro 2API em 8080 tinha 6 chaves criadas manualmente, com `server_key_metadata`/`created_at`.)

## Falhas encontradas (teste real)

### 1) WebUI não conectava (127.0.0.1:9091)
- Sintoma: Firefox "não foi possível conectar" em `127.0.0.1:9091`.
- Causa real: processo 2API parado (`ss` sem 9090/9091; `makai opencode2api status` = parado). Não era proxy do navegador.
- Ação: `makai opencode2api start`.
- Correção de produto: TUI/default já chama `ensureOpenCode2ApiForChat()` ao abrir; faltava não derrubar no fechamento (ver item 2).

### 2) Makai encerrava o 2API ao sair
- Sintoma/risco: ao abrir Makai, 2API subia; ao fechar, finalizador chamava `stopOpenCode2ApiBackground()`.
- Causa: `registerOpenCode2ApiAutoStop()` + finalizador em `default.ts` e `run.ts`.
- Correção: manter `ensureOpenCode2ApiForChat()` no start, remover stop automático no exit. Parada manual: `makai opencode2api stop`.

### 3) "invalid local API key" / provider apontando para config errado
- Sintoma: erro de chave local inválida no uso do provider.
- Causa: `~/.config/makai/opencode.jsonc` stale (`baseURL http://127.0.0.1:8080/v1`, `apiKey {file:.../secrets/opencode2api.key}` inexistente) + merge antigo não atualizava provider existente.
- Correção código: `writeOpenCode2ApiProviderConfig()` passou a atualizar `provider.opencode2api`/`providers.opencode2api` existente via `jsonc-parser` (preserva JSONC).
- Correção local aplicada: config apontado para `http://127.0.0.1:9090/v1` com a server_key real.

### 4) WARP não habilitado no primeiro boot/config existente
- Sintoma: UI mostrava pool/proxy sem WARP ativo; config tinha `warp.enabled:false`.
- Causa: `ensureConfig()` não habilitava WARP por padrão (só tratava listen/webui/keys/anon/upstream).
- Correção código: `ensureConfig()` define default WARP quando ausente (`enabled:true`, `pool_size:2`, `stack:"ipv6"`); setup interativo força WARP habilitado ao aplicar.
- Limite: não força `enabled:false -> true` em todo start para não sobrescrever escolha manual via WebUI; setup/primeiro boot cobrem o caso.
- Evidência após correção+restart: log `OpenCode WARP/ipv6 pool ready (max 2 exits, preloading 1)` e exits `ready at ...`.

### 5) "Key pool Cooling down" (LiNlB)
- Sintoma: WebUI mostrou key Zen em cooldown.
- Causa: cooldown/rate-limit upstream da chave Zen (429), não falta de server_key local e não falta de WARP.
- WARP ativo não limpa cooldown da chave upstream. Ação: aguardar cooldown, trocar/adicionar chave, ou usar outra conta/tier.

## Comportamento do setup interativo (Makai)
- Comando: `makai opencode2api setup --force` (ou automático no `makai`/`bootstrap run` quando TTY e falta upstream/default password).
- Faz: detecta estado, abre URL de chave (`https://opencode.ai/zen`/go), recebe chave upstream, salva em `zen_keys/go_keys`, desliga anonymous, define senha WebUI, força WARP enabled, reinicia 2API, sincroniza config do Makai, diagnostica.
- Não pede/gera chave upstream "fake"; server_key local é gerada localmente.

## Verificação rápida
```bash
cd /home/cas/Desktop
./makai opencode2api status
./makai opencode2api diagnose
ss -ltnp | grep -E ':9090|9091'
tail -n 60 ~/.local/share/makai/opencode2api/opencode2api.out.log
```

## Teste local (2026-12-10)
- Reset + setup via fluxo interativo: OK (usuário confirmou que abriu/configurou).
- `diagnose`: running, auth ok, models 50, serverKeys 1, warp enabled (pool 2, ipv6), Zen key configurada.
- WARP logs confirmam pool pronto após restart (`OpenCode WARP/ipv6 pool ready ...`).
- Observação: o 2API não deve ser parado ao fechar o Makai (corrigido).

Campos úteis no `diagnose`: `running`, `auth`, `models`, `serverKeys`, `warp.enabled/poolSize/stack`, `hasZenKey`, `anonymous`, `config`.

## Arquivos alterados (correção)
- `packages/cli/src/opencode2api.ts`
- `packages/cli/src/commands/handlers/default.ts`
- `packages/cli/src/commands/handlers/run.ts`
- `packages/cli/src/commands/handlers/bootstrap/run.ts`
- `packages/cli/src/commands/handlers/opencode2api/setup.ts` (novo)
- `packages/cli/src/commands/commands.ts`
- `packages/cli/src/index.ts`
- `docs/opencode2api/13-makai-bootstrap-2api.md` (este registro)

## Pendências / limites conhecidos
- UI do setup ainda é sequencial (clack prompts), não formulário único "tela bonita" com API+usuário+senha simultâneos (pedido do usuário).
- 2API é binário externo: cooldown/429/WARP real dependem do upstream e do suporte do binário/host.
- `makai opencode2api diagnose` reporta estado local/config; não substitui inspeção de cooldown por chave no WebUI/log.
- Build-lab `scripts/build-cli.sh` pode falhar por auditoria pré-existente não relacionada (lint/typecheck do repo inteiro); build direto do CLI foi usado para validar este patch.

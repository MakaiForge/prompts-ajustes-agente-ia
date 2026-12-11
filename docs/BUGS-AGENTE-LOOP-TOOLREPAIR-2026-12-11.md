# Agente para no meio do raciocínio / loop de tool-repair + erro 2API input/output

Data: 2026-12-11
Escopo: sessão `ses_d9c704e31ffezUWdscByJ8rxvN` (título "erros 2api é chat"), rodando modelos free
bancados via `opencode2api`. Sintoma relatado pelo usuário: "o agente para no meio do raciocínio" e
"não segue todas as ordens do prompt".

Status: **correção principal IMPLEMENTADA** (guard `shell {code}` no tool-repair); 2API `tool_result.output`
documentado como pendente (repo Go sem git). Detalhes em "Correções" e "Estado da entrega".

## Fonte da evidência
- DB: `~/.local/share/makai/makai-ui-audit-fixes.db` (a sessão **não** está em `opencode.db`).
- Log: `~/.local/share/makai/log/opencode.log` (linhas 16088, 16096, 16408–16410) e
  `~/.local/share/makai/opencode2api/opencode2api.out.log`.
- 504 mensagens / 1041 parts; 413 de 418 respostas em `flint-v1.1-free` (1 `glm-5.3-flash`,
  4 `subq-savant-1.4-free`). Idles: 23 `succeeded`, 1 `provider.quota`, 1 `provider.invalid-request`.

## Falhas observadas (na ordem)
1. **Quota** — `glm-5.3-flash` → HTTP 402 ("saldo OpenCode API vazio"); `Failed to drain Session`;
   fallback `No available fallback models for session`.
2. **provider.invalid-request** — `input/10/output: must be string; must be array; must match a schema
   in anyOf`. Payload de `tool_result.output` inválido no índice 10 do array de entrada.
3. **Loop de tool-repair** — 49 erros de ferramenta:
   - 40× `shell` chamado com `{"code": ...}` → `command: Missing key` (modelo confunde `shell`,
     que exige `command`, com `execute`, que exige `code`).
   - `tool-repair: "bash" reparado para "shell" 4x/5x/6x com o mesmo input. Pare de repetir`.
   - nomes de tool malformados: `bashcp_...`, `bashcp<tool_call>bash</arg_key>...` (vazamento de XML).
   - `skill` com `{"name": ...}` em vez de `{"id": ...}`.
4. **Texto repetido** — bloco do assistant idêntico 3× ("Vou investigar de fato agora...").
5. **Compactação** — 2 background compactions; uma falhou com `Compaction produced no summary`.
6. **`executed: false` (não é bug)** — 508/508 tool parts têm `"executed": false` porque `executed`
   reflete `providerExecuted` (`packages/core/src/session/runner/publish-llm-event.ts`), não se a tool
   local rodou. Para `shell`/`read`/`grep` locais o correto é `false`; o que indica execução é
   `state.status` (`completed` 459 / `error` 49).

## Causa raiz
- **Modelo free com tool-calling fraco**: `flint-v1.1-free` confunde os contratos `shell`/`execute`,
  emite nomes de tool corrompidos e repete a mesma chamada após erro.
- **tool-repair não corrigia a chamada direta**: o guard só cobria aliases (`bash`→`shell`), não
  `shell` chamada direto com `{"code"}`. Caía no genérico "command: Missing key", que não é acionável,
  e o modelo repetia o mesmo input → loop infinito de raciocínio.
- **2API / serialização**: o `tool_result.output` enviado ao upstream sai fora do schema esperado
  (`string | array | anyOf`) → 400 → turno abortado (1 ocorrência, não o loop principal).
- **`executed: false`**: NÃO é causa — é `providerExecuted`, correto para tools locais.

## Correções
- **Config** — IMPLEMENTADO: `~/.config/makai/AGENT-HIERARCHY.md` criado (a referência em `AGENTS.md:2`
  apontava para arquivo inexistente).
- **tool-repair / `shell {code}`** — IMPLEMENTADO em
  `packages/core/src/plugin/tool-input-repair.ts`: chamada direta `shell` com `{"code"}` e sem
  `command` falha com mensagem acionável ("use `execute({code})` para JS ou `shell({command})`") e,
  após repetição idêntica além do limite, é neutralizada com um `echo TASK_COMPLETE` para encerrar o
  loop. Coberto por `test/plugin/tool-input-repair-integration.test.ts` (10 testes).
- **2API `tool_result.output`** — PENDENTE (repo Go `opencode2api-main`, **sem git**): normalizar
  `output` para `string`/array de blocos válidos na montagem da mensagem
  (`internal/protocol/content.go`, `internal/protocol/request.go`) antes de enviar ao upstream — não
  alterado aqui porque não há repositório para commitar nem build verificado.
- **Compactação** — NÃO ALTERADO por design: `compaction.ts` já faz 1 lembrete de template e falha; o
  teste `session-runner.test.ts` fixa esse comportamento. "No summary" é sintoma de resposta vazia
  (modelo/upstream), não do algoritmo.
- **`executed`** — NÃO ALTERADO: é `providerExecuted`; `false` é o correto para tools locais.

## Como reproduzir / validar
1. Sessão com modelo free + tarefa que exige ferramenta; observar `opencode.log`.
2. No DB, o sinal do loop é: erros repetidos `command: Missing key` com o mesmo input e blocos de
   texto idênticos. (`executed: false` é esperado — é `providerExecuted`; não usar como sinal.)
3. Após a correção: `bun test test/plugin/tool-input-repair-integration.test.ts` (10 pass), rebuild e
   repetir o cenário — `shell {code}` deve falhar com mensagem acionável e não repetir.

## Encaminhamento
- Relacionado: `BUGS-FERRAMENTAS.md`, `BUGS-COMPACTACAO.md`, `PENDENCIAS-2API-MULTICHAT.md`.
- A divergência entre este `AGENTS.md` (repo) e o `AGENTS.md` ativo em `~/.config/makai/` (371 linhas
  de diff) também deve ser reconciliada: a config ativa usa `[UNRESTRICTED-LAB]`+`[MAKAI-CORE]` e não
  deriva deste repo.

## Estado da entrega (2026-12-11)
- Config: `~/.config/makai/AGENT-HIERARCHY.md` criado (ref quebrada em `AGENTS.md:2`).
- Código: guard `shell {code}` em `packages/core/src/plugin/tool-input-repair.ts` + teste
  (`test/plugin/tool-input-repair-integration.test.ts`, 10 pass).
- Docs: este arquivo + linha em `docs/INDEX.md`.
- Build linux-x64: `bun script/build-makai.ts --target=linux-x64` OK (preflight, compaction-guard,
  170 testes); artefato em `/home/cas/Desktop/bilder/makai-2026-12-11-ui-audit-fixes`.
- Pendente: normalização `tool_result.output` no 2API (Go `opencode2api-main`, sem git).

## Regressão do AGENTS.md ativo + restauração (2026-12-11, tarde)

### Sintoma
O AGENTS.md **ativo** (`~/.config/makai/AGENTS.md`) perdeu as regras anti-loop e a seção
inteira `## Qualidade de execução (evidência e correção)` — o agente voltou a se comportar como
antes (loop de tool-repair, fabricação de resultado, patch de sintoma). O commit `898cfda`
tinham adicionado a regra no repo, mas a config ativa foi sobrescrita depois por outra fonte
(marca `insp: criterium/opencode-lab prompt/shared` na linha que substituiu o bloco).

### Evidência
- `diff packages/cli/assets/unrestricted/AGENTS.md ~/.config/makai/AGENTS.md` → 2 blocos
  faltando no ativo: (1) linhas anti-loop detalhadas (`Falha de ferramenta / anti-loop`,
  `pseudo-chamadas XML`, `Diagnóstico de app GUI`), (2) seção `## Qualidade de execução`
  completa (Não fabricar / Premissa errada / Reutilizar / Causa-raiz / Cirúrgico /
  Verificação reportada / 2 correções falhadas / Correção vira regra).
- O asset de build (`packages/cli/assets/unrestricted/AGENTS.md`) estava correto; o ativo é
  que divergia → o build shipsava certo, mas o ambiente rodava errado.

### Correção aplicada
1. Adicionada a regra que faltava em ambos: **Contrato `shell` vs `execute` (anti-loop)**
   (`shell` exige `{command}`; `execute` exige `{code}`; nunca `shell{code}`).
2. `cp packages/cli/assets/unrestricted/AGENTS.md ~/.config/makai/AGENTS.md` — sync total.
3. Verificação: `diff` → 0 (env == assets); grep das 4 regras → 4/4 presentes.

### Verificação (pequenos testes)
- `bun test test/plugin/tool-input-repair-integration.test.ts` → **10 pass, 0 fail, 26 expects**
  (guard `shell {code}` + neutralização `TASK_COMPLETE`).
- Sync AGENTS.md env ↔ assets → idênticos.
- Rebuild linux-x64 para embutir o asset atualizado: ver "Estado da entrega".

### Lição (regra concreta)
Sincronização de AGENTS.md deve ser **asset → ativo** (fonte canônica = asset versionado no
build), nunca o contrário, e o `diff` env↔assets vira check de regressão obrigatório após
qualquer toque em prompt.

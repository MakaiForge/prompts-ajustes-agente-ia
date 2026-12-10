# ADAPTACOES-T3CODE.md - o que foi aproveitado do t3code

Estudo do `pingdotgg/t3code` (MIT, "open-source control plane for coding agents") e a
implementacao, no Makai, dos tres itens de maior valor. Clones de estudo ficam em
`~/.local/share/makai/test-t3code/t3code` (fora do repo).

## Contexto: t3code x Makai
- **t3code** e um *control plane*: um servidor que orquestra agentes de terceiros e clientes
  (desktop Electron, web, mobile iOS/Android) que se conectam a ele via RPC autenticado.
- **Makai** e o *agente*: core de sessao, CLI/TUI, servidor, apps. Ele ja fala ACP como
  **servidor** (`packages/cli/src/commands/handlers/acp.ts`) e tem snapshot/revert,
  worktrees, integracoes MCP e voz.
- Foi tratado como *sinal de capacidades*, nao como codigo a copiar: a arquitetura e
  diferente e o estilo do fork (Effect, workspaces Bun) e proprio.

## O que ja existia no Makai (para nao reinventar)
| Capacidade | Onde |
|---|---|
| ACP como servidor | `packages/cli/src/acp/` + `commands/handlers/acp.ts` |
| Checkpoint/revert por turno | `packages/core/src/snapshot.ts`, `session/revert.ts` (trees git sem refs) |
| Worktrees por thread | `packages/core/src/worktree/` |
| Integracoes MCP com OAuth | `packages/core/src/integration`, `server/src/handlers/integration.ts` |
| Voz | `packages/app/src/voice/` |

## O que foi implementado (3 pacotes novos, com testes)
Todos: `package.json` + `tsconfig.json` que estendem `@tsconfig/bun`, sem caminho absoluto de
maquina, funcionam em Linux e Windows (spawn por argv, sem shell; `git` via PATH).

### 1. `packages/source-control` (`@opencode/source-control`)
Adaptadores de forge para revisao/PR, o `source-control-*` do t3code em escala pequena.
- `remote.ts`: parse de remote git (`https`, `ssh://`, `git@host:path`) -> `{ forge, host, owner, name }`.
  Detecta GitHub, GitLab, Bitbucket, Forgejo/Gitea/Codeberg, Azure DevOps; host desconhecido e mantido.
  **Remove credenciais** do remote (nada de token em log).
- `command.ts`: `exec`/`execOrThrow` com **argv** (nunca string de shell) - um nome de branch com
  `;` nao vira comando.
- `definition.ts` / `registry.ts`: descritores por forge + resolucao por host, com override para
  instancia self-hosted.
- `pull-request.ts`: `open()` faz `git push` e abre a PR pela API REST de cada forge. Token vem
  de variavel de ambiente (`GITHUB_TOKEN`, `GITLAB_TOKEN`, `BITBUCKET_TOKEN`, `FORGEJO_TOKEN`,
  `AZURE_DEVOPS_TOKEN`), nunca de arquivo de config.
- Testes: `test/{remote,command,registry,pull-request}.test.ts` (15 testes).

### 2. `packages/acp-client` (`@opencode/acp-client`)
ACP como **cliente** - o inverso do que o Makai ja faz. Permite o Makai *dirigir* outros agentes
(Claude Code, Codex, Gemini CLI, OpenCode, Kimi, Qwen, Grok...).
- `registry.ts`: catalogo de agentes ACP (comando argv de cada um) + `find`/`installed`.
- `launch.ts`: `plan()` monta argv/env/cwd sem spawnar (testavel e exibivel).
- `agent.ts`: `start()` spawna o agente por stdio, abre uma sessao ACP e expoe `prompt()`/`close()`.
  `stdioStream()` adapta o stdin de child do Bun (FileSink) ao stream que o SDK espera.
  Permissao de ferramenta: por padrao **nega**; so roda se o chamador escolher uma opcao `allow`.
- Testes: `test/{registry,launch}.test.ts` e `test/agent.integration.test.ts` (agente ACP fake por
  stdio, sem rede: handshake, `session/new`, `session/prompt` e coleta do texto em streaming).

### 3. `packages/evals` (`@opencode/evals`)
Workflow de avaliacao de comportamento, inspirado em `t3code/evals`.
- `scenario.ts`: cenario = prompt + checks (`contains`, `matches`, `not-contains`, `equals`, `custom`).
- `runner.ts`: `run` (uma cenario, nunca lanca: erro vira resultado) e `runAll` (filtro, concorrencia).
- `report.ts`: relatorio em texto, JSON e exit code (0 tudo passou / 1 alguma falhou).
- `cli.ts`: roda `scenarios/*.eval.ts`. Offline por padrao (sender `echo`); um sender real entra por
  `MAKAI_EVAL_SEND=<modulo>`, entao a rede e opcional e explicita.
- `scenarios/example.eval.ts`: cenario de exemplo.
- Testes: `test/{runner,report}.test.ts` (10 testes).

## Verificacao (rodada nesta maquina)
| Pacote | `bun test` | `tsc --noEmit` |
|---|---|---|
| source-control | 15 pass / 0 fail | limpo |
| acp-client | 7 pass / 0 fail (inclui integracao real com agente ACP fake) | limpo |
| evals | 10 pass / 0 fail (CLI de exemplo: 1/1, exit 0) | limpo |

`bun install` na raiz foi rodado para linkar o novo pacote; o lockfile foi atualizado.

## Nao implementado (avaliado e descartado por escopo/valor)
- Apps mobile (React Native/Expo) e servidor event-sourced completo do t3code: e a arquitetura
  central dele, nao um recurso isolavel.
- `ssh`/Tailscale/T3 Connect, secret providers (1Password): uteis mas infraestrutura de outro produto.
- Nativos (snapshots Hyprland/KDE, Ghostty, Apple speech): especificos de plataforma do t3code.

## Ligacao com os modelos ja disponiveis aqui (feito)
O Makai desta maquina ja expoe dois endpoints OpenAI-compatible: o 2API em `127.0.0.1:8080/v1`
(11 modelos gratuitos, ex. `subq-savant-1.4-free`, `big-pickle`) e o copilot em `127.0.0.1:4141/v1`.
`evals` foi ligado a eles:

- `src/senders/openai-compatible.ts`: `make({ baseUrl, model, apiKey })` fala com qualquer endpoint
  OpenAI-compatible; `fromEnvironment()` le `MAKAI_EVAL_BASE_URL`, `MAKAI_EVAL_MODEL`, `MAKAI_EVAL_API_KEY`
  (a chave nunca e impressa; erro e truncado e mascarado).
- `src/senders/local.ts`: default export pronto para `MAKAI_EVAL_SEND`.
- `scenarios/local-model.eval.ts`: dois cenarios (aritmetica e seguir instrucao) com checks tolerantes.
- Testes: `test/senders.test.ts` (4 testes, `fetch` stubado: URL, bearer, corpo, conteudo em array,
  erro sem vazar chave, override de modelo).

**Verificacao real**: rodado contra o 2API com o modelo `subq-savant-1.4-free`:
```
PASS  arithmetic  (3277ms)
PASS  instruction following  (761ms)
2/2 scenarios passed   [exit 0]
```
Exemplo de uso:
```bash
MAKAI_EVAL_SEND=src/senders/local.ts MAKAI_EVAL_BASE_URL=http://127.0.0.1:8080/v1 \
MAKAI_EVAL_MODEL=big-pickle MAKAI_EVAL_API_KEY=<chave> bun run src/cli.ts scenarios/local-model.eval.ts
```

## Proximos passos (se quiser)
- Ligar `source-control` ao fluxo de worktree do Makai (botao "abrir PR" na sessao).
- `acp-client` ja foi exercitado contra um agente ACP real: `test/makai.integration.test.ts` acha o
  binario sem caminho fixo (`MAKAI_BIN`, depois PATH, depois `packages/cli/dist/<alvo>/bin/makai`) e
  roda handshake + `session/new` + `session/prompt` contra o proprio Makai (8 pass / 0 fail na suite,
  com o modelo apontado para o 2API local via `OPENCODE_CONFIG`). Nenhum agente externo (Claude Code,
  Codex, Gemini...) esta instalado aqui; com `npx` eles podem ser instalados depois.
- Ligar `evals` ao CI (`bun run --cwd packages/evals test`) usando o sender local.

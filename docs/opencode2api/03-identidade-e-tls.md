# 03 - Identidade e TLS

## Por que "parecer o CLI oficial" importa
O gate inspeciona o handshake TLS. O CLI oficial é um binário Bun compilado (BoringSSL) com um
ClientHello específico (17 cipher suites e 12 extensões em ordem exata). Se você mandar de Node.js
(OpenSSL) o upstream recusa com `403`. Por isso o bridge:
- roda em **Bun** (`bun server.js`); bloqueia start acidental em Node, salvo `ALLOW_NODE=1` para testes offline;
- tem `transport-fingerprint.js` para comparar com `transport-baseline.json` (`bun run fingerprint:check`).

## O que é derivado dinamicamente
| Camada | Fonte |
|---|---|
| Versão do CLI e piso mínimo | `opencode.ai/update/api/latest/cli/npm` |
| Receita do session id (charset, tamanho) | `packages/schema/src/identifier.ts` |
| Prefixo da sessão | `packages/schema/src/session-id.ts` (`ses_`) |
| Template de User-Agent | `packages/core/src/app.ts` |
| Headers de gate obrigatórios/opcionais | `packages/core/src/session/model-request.ts` |
| Lista de tools e allowlist | `packages/core/src/tool/plugin/*.ts` |
| Schemas das tools | AST dos plugins + `@opencode/schema/*` |
| Endpoints de inferência | `models.opencode.ai/api.json` |

Falhando a rede, há fallback fixo (versão `2.0.32`, `ses_` + 12 hex + 14 base62, 7 headers etc.).

## Header de sessão
`identity` expõe `headers`: `x-opencode-session-id`, `x-session-affinity`, `X-Session-Id`,
`User-Agent`, `x-opencode-project`, `x-opencode-session`, `x-opencode-client`.
A sessão é um `ses_<12hex><14base62>` e é renovada quando o upstream a rejeita.

# EVAL-OPENBOT.md - avaliacao do CopilotKit/OpenBot

Pesquisa de 2026-12-08 sobre `CopilotKit/OpenBot` (MIT no template do app; o componente
CopilotKit Intelligence e licenciado a parte), para decidir o que vale trazer ao Makai.
So pesquisa: nada foi clonado, instalado ou integrado.

## O que e
- Workspace self-hostable de "AI coworkers": bots com cargo, memoria, ferramentas e um
  computador proprio (browser + shell + arquivos), rodando no laptop ou em Kubernetes.
- Monorepo Bun/TypeScript (~14,8k estrelas, ativo em dez/2026, versao 1.2.12, homepage https://open.bot).
- Stack: app React/Vite (3010), API Hono (3001), agent-computer (4100), agent-harness (4202),
  supervisor (4500/4300), PostgreSQL (5432); desktop Tauri (Rust), mobile, harnesses em Python.
- Nao e um CLI de agente: e um produto/workspace completo. Nao ha SDK/CLI publico; o nucleo
  (`@openbot/shared`) e `private`, sem pacote npm publicado.

## Protocolos
- **AG-UI** (da CopilotKit): canal agente <-> frontend; cada harness de framework fala AG-UI.
- **MCP** por URL com OAuth completo (PKCE S256, RFC 9728/8414/7591/8707/9207) via `@modelcontextprotocol/sdk/client/auth`.
- REST/OpenAPI 3.1 e AsyncAPI (WebSocket de streaming).
- Endpoints de modelo OpenAI-compatible (`OPENAI_BASE_URL`), mais Anthropic e Google.
- ACP nao aparece na documentacao.

## Recursos
- 8 primitivas (pares): Conversations, Routines, Memory, Skills, Apps, Computer, Approvals, Activity.
- Governanca: politica de acoes em Cedar, permissoes de ferramentas, papeis, auditoria em PostgreSQL, Vault.
- Conectores (Composio, Arcade, Google Drive, Notion, MCP custom), UI generativa, handoff entre bots.
- Superficies: web, desktop (macOS/Windows), mobile, Slack, Teams. Deploy Docker/Helm.

## Mecanismos reutilizaveis por um CLI de agente
- Handoff AG-UI com dois blocos de instrucao (`standing-role:<bot>`, `granted-tools:<bot>`) em `shared/bot-prompt.ts`.
- Continuacao estilo "Stop hook": se o modelo termina so em texto, checa se o trabalho acabou e
  reenvia no maximo 2 vezes com uma mensagem "o que falta" (nao persistida).
- Gestao de janela de contexto: limpa resultados de tool antigos para uma nota curta recuperavel
  (`recall_earlier_results`), com gatilho em tokens.
- Cliente MCP com OAuth completo (descoberta, registro dinamico, PKCE, refresh, vault).
- Abstracao de providers (`shared/model-providers.json`) e deteccao de janela de contexto por capabilities.
- Gateway de tools com politica + auditoria (Cedar, decisao antes/depois, fail-closed).

## Decisao
O Makai ja cobre o loop de agente, MCP com OAuth (`packages/core/src/integration`) e ACP como
servidor. As ideias colaveis seriam: (a) continuacao "Stop hook" no loop autonomo, (b) limpeza de
resultados antigos de tool com recall, (c) o padrao de dois blocos do handoff AG-UI. O restante e
infraestrutura acoplada ao produto e a Intelligence proprietaria - nao trazer.

Fontes: https://github.com/CopilotKit/OpenBot · docs/architecture.md · docs/agent-frameworks.md ·
docs/plugins/mcp-by-url.md · docs/configuration.md · https://open.bot

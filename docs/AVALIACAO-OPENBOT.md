# Avaliação do CopilotKit/OpenBot

Estudo de 2026-12-08 sobre o repositório `CopilotKit/OpenBot` (<https://github.com/CopilotKit/OpenBot>),
para decidir o que, se algo, vale trazer para o Makai Coder.

## O que é

Workspace self-hostable de "AI coworkers" (bots com cargo, memória, ferramentas e computador
próprio), rodando no laptop ou em Kubernetes. É um **produto completo**, não um CLI pequeno.

| Campo | Valor |
| --- | --- |
| Licença | MIT para o template da aplicação; o componente **CopilotKit Intelligence** é licenciado à parte |
| Linguagem | TypeScript (dominante), Rust (desktop Tauri), Python (harnesses de agente) |
| Nome canônico | `CopilotKit/OpenBot` (`openbot` redireciona) |
| Versão | `1.2.12` na `main`; homepage <https://open.bot> |

## Arquitetura (resumo)

- Frontend React/Vite (`app`, porta 3010), API Hono (`server`, 3001), `agent-computer` (Chromium +
  workspace + file tools, 4100), `agent-harness` (4202), `supervisor` (4500/4300), PostgreSQL.
- **AG-UI** é o protocolo agente↔frontend; ~14 harnesses por framework (`agent-langgraph-ts`,
  `agent-mastra`, `agent-crewai`, `agent-openai-agents`, `agent-claude-sdk`, ...) falam AG-UI.
- **MCP** para ferramentas (servidores remotos por URL, OAuth PKCE S256 completo).
- **OpenAI-compatible** para modelos (`OPENAI_BASE_URL`, `ANTHROPIC_BASE_URL`, ...), com
  `shared/model-providers.json` centralizando os fatos por provider.
- ACP não aparece na documentação do repo.

## O que vale a pena reaproveitar (ideias, não bibliotecas)

Não há pacote npm público do núcleo (`@openbot/shared` é `private`), então nada é importável
diretamente. Padrões interessantes para o Makai:

1. **Handoff AG-UI com instruções em dois blocos** (`standing-role:<bot>`, `granted-tools:<bot>`) em
   `shared/bot-prompt.ts` — injeta papel + regras sem repeti-las a cada turno.
2. **Continuação estilo "stop hook"**: quando o modelo termina só em texto, o servidor reenvia no
   máximo 2 vezes com uma mensagem "o que falta" (não persistida) para o loop autônomo.
3. **Gestão de janela de contexto**: limpa resultados antigos de tool para uma nota curta
   recuperável por `recall_earlier_results`, com gatilho por tokens.
4. **Cliente MCP com OAuth completo** (descoberta, registro dinâmico, PKCE, refresh) — boa referência
   se o Makai precisar falar MCP autenticado.
5. **Abstração de providers** + detecção de janela de contexto por capabilities declaradas.
6. **Gateway de tools com política (Cedar) + auditoria** (decisão antes/depois, fail-closed).

## Comparação com o Makai

O Makai (fork de agente conversacional) já tem o loop de chat, mas não tem governança/auditoria de
ações, computador isolado por bot, cliente MCP OAuth robusto nem multi-provider abstrato. As peças
mais "coláveis" são as de protocolo/contexto/continuação (itens 1–3). O restante é infraestrutura
acoplada ao produto e à Intelligence proprietária.

## Decisão

Por enquanto **só referência**: nada foi copiado. O repositório fica registrado como fonte de padrões
para quando o Makai precisar de gestão de contexto, handoff ou um cliente MCP autenticado.

Fontes: <https://github.com/CopilotKit/OpenBot> · `docs/architecture.md` · `docs/agent-frameworks.md` ·
`docs/plugins/mcp-by-url.md` · `docs/configuration.md` · <https://open.bot>

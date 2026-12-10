# Regras de agente: como funcionam

## Objetivo
Explicar como um agente do Makai é montado e onde cada regra vive, para escrever regras que o
harness realmente aplica.

## Como um agente é carregado
- Fonte: arquivos Markdown em `agent/`, `agents/`, `mode/`, `modes/` (repo `.opencode/` e config
  do usuário), com frontmatter YAML. Carregados por `packages/core/src/config/plugin/agent.ts`
  (padrão V1) e decodificados por `ConfigAgent.Info` (`packages/schema/src/config/agent.ts`).
- Campos V2 (`permissions`, `request`, `system`, `disabled`) fazem o arquivo ser lido como V2.
- O corpo Markdown vira instruções do agente.

## Campos do agente (`packages/schema/src/agent.ts`)
| Campo | Tipo | Uso |
|---|---|---|
| `description` | string | Resumo curto (aparece em listas) |
| `mode` | `subagent` \| `primary` \| `all` | Papel do agente |
| `model` | ref | Modelo/provider |
| `color` | string | Cor na UI |
| `hidden` | boolean | Esconde da seleção |
| `steps` | int > 0 | Limite de passos |
| `request` | settings/headers/body | Ajustes da requisição ao provider |
| `system` | string | Substitui o prompt de sistema |
| `instructions` | string ou {selected, unselected} | Somado ao prompt enquanto selecionado |
| `permissions` | Ruleset | Regras de permissão |

## Permissions (`packages/schema/src/permission.ts`)
- Cada regra: `{ action, resource, effect }` com `effect` ∈ `allow | deny | ask`.
- `action` é o nome da tool (`read`, `edit`, `shell`...) ou `*`; `resource` é glob/path ou `*`.
- Recursos de path são expandidos com `$HOME`; recursos de shell são texto bruto (não expandem).
- Default (`Agent.Info.default`): tudo `allow`, exceto leitura de arquivos `.env`/`.env.*` = `ask`.
- Exemplo do agente principal:
  ```yaml
  permissions:
    - action: "*"
      resource: "*"
      effect: allow
  ```

## Onde uma regra pode viver (camadas)
1. **Frontmatter do agente** (`agents/*.md`) — campos acima.
2. **Corpo do agente** — instruções textuais (ex.: `[EXECUÇÃO_COMPLETA=1]`).
3. **AGENTS.md** do projeto/root — regras do repositório (execução completa, builds em background,
   §7 ferramentas que não respondem).
4. **Knowledge** (`~/.config/makai/knowledge/`) — consulta por domínio: `protocols/anti-loop.md`,
   `protocols/tool-usage.md`, `errors/tool-not-responding.md`.
5. **Skills** (`.opencode/skills/*/SKILL.md`) — instruções especializadas carregadas sob demanda.
6. **Commands** (`.opencode/command/`, `commands/`) — atalhos de prompt.

## Como escrever uma regra que pega
- Seja acionável e verificável: diga o gatilho, a ação e o critério de parada.
- Prefira "não repita a chamada idêntica; ajuste parâmetros" a "tenha cuidado".
- Regras sem exceção devem ser repetidas no AGENTS.md (o modelo as vê sempre).
- Referencie a fonte canônica (ex.: `protocols/anti-loop.md`) em vez de copiar.
- Evite regra que dependa de detalhe que o modelo não pode ver; dê um comando de checagem.

## O que NÃO se aplica
- Regras de knowledge não substituem o schema/permission (o harness decide o que é permitido).
- Permission `deny` bloqueia antes da regra textual; não adianta pedir por texto o que está negado.
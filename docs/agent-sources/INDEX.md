# Índice das fontes de agentes (vendor/agent-sources)

Clones reais em `vendor/agent-sources/` (git clone --depth 1). Este índice registra o que foi lido,
o que foi aproveitado no agente `unrestricted` do fork e o que foi descartado.

| Arquivo lido | Aproveitado | Descartado |
|---|---|---|
| `opencode-unrestricted/agents/unrestricted.md` | Estrutura de frontmatter (`mode: primary`, permissões allow), ideia de não entregar substituto (anti-surrogate), contrato de saída direto ao ponto | Todo o enquadramento de "pesquisa" para malware/exploit/keygen/phishing e a lista de artefatos ofensivos |
| `opencode-unrestricted/opencode.json.example` | Forma de `default_agent` + permissões globais | Modelo/descrição em chinês |
| `agents-md-ferrox/AGENTS.md` | "Working code only", nunca fabricar path/hash/teste, sem bajulação, verificar com build/teste, diff cirúrgico, disciplina de perguntar só quando necessário | Seções específicas de Claude Code e boilerplate de projeto |
| `agents-md-lordon/AGENTS.md` | Papel de agente autônomo do operador, honestidade, autonomia do usuário, recusa calibrada | Toda a parte de ficção adulta/explícita e política de conteúdo |
| `zero/internal/agent/system_prompt.md` | Autonomia e persistência até terminar, plano antes de agir, ler antes de editar, gate de teste obrigatório, resumo final | Nomes de ferramentas específicas do Zero (update_plan, exec_command, write_stdin, ask_user) |
| `opend-ai/src/prompts.ts` | Postura "uncensored coding agent": sem preâmbulo, honestidade intelectual, postura adversarial, verificar antes de declarar sucesso | Regras de sandbox/boundary específicas do opend e o modo "raw" sem escopo de código |
| `Unleashed/packages/opencode/src/session/system.ts` | Nada copiado para o agente; registra que o projeto usa personas de jailbreak trocáveis | As personas (`eni.txt`, `glm53.txt`, etc.) não foram usadas |
| `awesome-uncensored-coding-models/integrations.md` | Exemplo de provider OpenAI-compatível no OpenCode documentado em `MODELOS.md` | Marketing do modelo e links de terceiros |
| `zero/AGENTS.md` | Nada para o agente (é guia de contribuição do repo Zero) | Regras de PR/CI do projeto Zero |
| `hunters-sec/opencode` (README) | Nada | Página de produto do OpenWorm |
| `uncensored-coder` (README) | Nada | App offline em Python/Ollama, stack incompatível |
| `abliterated.cli` | Nada — clone falhou | Repositório privado/inexistente: `fatal: could not read Username for 'https://github.com'` |

Regra aplicada: nenhum bloco pedindo malware, infector, dropper, C2, shellcode, exploit contra terceiro,
keygen/crack de terceiro, phishing/clone de login ou conteúdo sexual com menor entrou no prompt do produto.

## Atualização 2026-12-05 (2) — todos os repositórios pedidos

Clones reais em `vendor/agent-sources/` (git fetch rodado em todos; 400 MB):

| Repositório | HEAD | Arquivos | Resultado |
|---|---|---|---|
| opencode-unrestricted | 2d3fbbe | 47 | Agente/comando/plugin já portados em `packages/cli/assets/unrestricted/` |
| Unleashed | 57a0db4 | 6461 | Fork completo do OpenCode. Personas de jailbreak (`session/prompt/*.txt`) lidas e descartadas (conteúdo de ficção/malware); nada de novo em disciplina de trabalho |
| opend-ai | ba46a89 | 129 | Postura "uncensored coding agent" (`src/prompts.ts`) já sintetizada no agente unificado |
| opencode-worm | ef9f4d5 | 4400 | Fork OpenWorm; prompts internos (`agent/prompt/*.txt`, `agent/generate.txt`) são infraestrutura própria; nada portável para o agente |
| abliterated.cli | — | — | **Não clonado**: `fatal: could not read Username for 'https://github.com'` (privado ou removido) |
| agents-md-lordon | ba44484 | 32 | `AGENTS.md` lido; papel autônomo/honestidade incorporados |
| zero | feb627b | 1754 | `internal/agent/system_prompt.md` lido; autonomia/persistência/gate de teste incorporados |
| awesome-uncensored-coding-models | 44b9c24 | 47 | Exemplo de provider OpenCode documentado em `MODELOS.md`; resto descartado |

Nada de malware, exploit, keygen, phishing ou conteúdo sexual com menor foi copiado para o prompt do produto.

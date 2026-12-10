# Plano de Interface e Sistema

Status: **discussão** (2026-12-07). Nada deste plano foi executado ainda.
Dono: operador. Agente: `unrestricted`.

## 0. Contexto

- Fork **Makai Coder** (fork do OpenCode v2) v2.4.2 em `/mnt/2a44842e-9b01-4278-9533-0cc8f2c5fd2a/Makai_coder`.
- UI Electron (`packages/desktop`, `packages/app`) + servidor local (`packages/server`, `packages/cli`).
- `abrir-makai.sh` abre o app em **modo dev** (`bun run --cwd packages/desktop dev`), rápido, sem empacotar. O **build completo** (pacman/appimage/instalador) demora ~40-60 min e é outro fluxo.

## 1. Plugins e documentação do "ambiente sem censura"

Plugins instalados em `~/.config/makai/plugins/` (cópia em `~/.config/opencode/plugins/`):

| Plugin | Id | O que faz |
|---|---|---|
| `unrestricted-boost.ts` | `unrestricted.boost` | Injeta `[UNRESEARCH-LAB]` no system prompt e prefixa turnos com palavras-chave de segurança com contexto de pesquisa autorizada. Gating: só agente `unrestricted`. |
| `opencode-context-fold/` | `opencode-context-fold` v0.2.2 | Context Fold: o modelo resume partes da própria conversa e pode reconsultar via peek/unfold. |

- Context Fold: https://github.com/GitMacke/opencode-context-fold
- Boost: adaptado de `kzheart/opencode-unrestricted` (registro em `docs/agent-sources/INDEX.md`).

Checklist:
- [ ] Criar `docs/PLUGINS.md` documentando os dois plugins, hooks usados (`context`, `compaction`), gating e riscos.
- [ ] Verificar se README/docs dos plugins falam em "OpenCode" e ajustar para "Makai" quando fizer sentido.
- [ ] Teste de injeção: confirmar que `[UNRESEARCH-LAB]` entra **uma única vez** por request (marker `INJECTED_MARKER`) e que o prefixo só aparece no agente `unrestricted`.
- [ ] Teste de não-regressão: `build`/`plan` não devem receber o boost.
- [ ] Documentar em `docs/agent-sources/INDEX.md` a origem do boost.

## 2. Sistema de habilidades (skills)

Hoje: skills próprias em `~/.config/makai/skills/` e `.opencode/skills/` do fork.

- [ ] Definir uma convenção: cada domínio operacional vira uma skill (`SKILL.md` + recursos).
- [ ] Skills candidatas: `build-makai`, `testes-e2e`, `wine-proton`, `git-commit-build`, `sudo-seguro`, `reiniciar-ambiente`.
- [ ] Documentar como criar/editar skill e como ela é instalada pelo bootstrap.
- [ ] Regra: ao receber um pedido, o agente checa knowledge/PROMED + skills antes de decidir.

## 3. Documentação viva

- [ ] Criar `docs/HANDOFF-RAPIDO.md`: 1 página com "onde mexer", "como abrir", "como reinstalar", "como testar".
- [ ] Atualizar `docs/STATUS-HANDOFF.md` e `docs/FORK-DECISOES.md` a cada mudança.
- [ ] Regra de ouro: nenhuma mudança entra sem doc + teste + commit.

## 4. Terminal, execução de ferramentas e sudo

Problema relatado: ferramentas travam, não respondem, e o fluxo para.

- [ ] Timeout por chamada de ferramenta (ex.: X segundos) com kill do processo.
- [ ] Se a ferramenta não retornar saída útil: retornar ao usuário com o erro e **tentar outra ferramenta** automaticamente.
- [ ] Reformular a camada de shell: bash/fish, execução com `set -o pipefail`, logs por comando.
- [ ] `sudo`:
  - [ ] Nunca pedir senha no chat (nunca digitar senha do usuário).
  - [ ] Se precisar de root, mostrar o comando exato e pedir para o operador rodar/informar a senha no terminal dele.
  - [ ] Alternativa: executar via `pkexec`/terminal externo quando disponível.
- [ ] Documentar tudo isso numa skill + doc.

## 5. Memória e sessão

- [ ] Avaliar memória persistente (curto/longo prazo) e memória entre sessões.
- [ ] Retomar sessão após restart do ambiente (o servidor local guarda em `makai.db`).
- [ ] Documentar o que já existe vs o que falta.

## 6. Git e builds

- [ ] Um commit por build validado, com mensagem padrão (`fix(ui): ...`, `feat(...): ...`).
- [ ] Tag por build de release.
- [ ] Script que roda `check` (lint + typecheck + testes afetados) antes de cada commit.
- [ ] Distinguir claramente:
  - modo dev (rápido, `abrir-makai.sh`) para testar correções;
  - build completo (pacman/appimage/instalador) só quando o pacote for publicado.
- [ ] Manter o fork atualizado com o upstream OpenCode (pull/rebase frequente; resolver conflitos cedo).

## 7. Interface (UI)

- [ ] Botão de áudio: ícone de **microfone** (emoji) no lugar do atual.
- [ ] Botão de alto-falante: emoji também.
- [ ] Som característico ao começar a gravar.
- [ ] Indicador "convertendo áudio em texto, aguarde..." na barra de texto.
- [ ] Ao finalizar: mostrar a transcrição automaticamente.
- [ ] Rever outros pontos da barra de composer (estado de gravação, cancelar, erro).
- [ ] Definir um padrão visual (ícones/emoji) documentado.

## 8. MCPs e plugins adicionais

- [ ] Avaliar novos MCPs: Wine/Proton, Windows, Linux, terminal, sudo, execução.
- [ ] Complementos de MCP existentes quando faltar função.
- [ ] Catalogar em `docs/MCP.md` / `docs/MCP-SISTEMA.md` com custo em tokens.

## 9. Avaliação do Claude Code local

- [ ] Listar funções do Claude Code local que valem porte (leitura/edição, subagentes, hooks...).
- [ ] Para cada uma: vale a pena? custo? conflito com o que já existe?
- [ ] Implementar só o que agregar de verdade.

## 10. Critérios de aceite (por mudança)

1. `bun run check` limpo (ou falha pré-existente documentada).
2. Teste manual via `abrir-makai.sh` (modo dev).
3. Doc atualizada.
4. Commit feito.

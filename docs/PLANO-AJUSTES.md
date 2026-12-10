# PLANO DE AJUSTES E MELHORIAS

> Documento vivo do fork Makai Coder. Atualizar a cada mudança.
> Fork: `/mnt/2a44842e-9b01-4278-9533-0cc8f2c5fd2a/Makai_coder`
> Context Fold: https://github.com/GitMacke/opencode-context-fold
> Upstream: https://github.com/anomalyco/opencode

## 0. Regra de manutenção (a mais importante)

- A fonte da verdade é o FORK. O que está em `~/.config/makai` e `~/.local/share/makai` é INSTALADO pelo bootstrap e pode ser sobrescrito.
- Para mudar agente, knowledge, MCP, plugin, guardas, tema ou config: editar no fork -> instalar pelo bootstrap -> verificar.
- Cada correção: `bun run check`, testar o que mudou, commit com mensagem clara e registro aqui (data, commit, resultado).
- Este documento é o checklist. Marcar `[x]` com data e commit.

## 1. Como este ambiente roda (não confundir ABRIR com COMPILAR)

- `abrir-makai.sh` (padrão `dev`): NÃO gera pacote. Sobe o Electron em modo dev
  (`bun run --cwd packages/desktop dev --build-server -- --no-sandbox --disable-gpu --ozone-platform=wayland`,
  `OPENCODE_DESKTOP_ISOLATED_SERVER=1`), renderer em `http://localhost:5173` e servidor CLI isolado
  (`serve --service`). É o ciclo rápido de correção/teste.
- `abrir-makai.sh installed`: abre o binário instalado (ex.: `/opt/Makai Dev/ai.makai.desktop.dev`),
  que pode não ter as correções.
- COMPILAR de verdade é outro processo e demora ~40-60 min: binário CLI
  (`packages/cli/script/build.ts`) e pacotes desktop (pacman/AppImage/nativo via electron-builder).
  Fluxo: corrigir -> testar via `abrir-makai.sh` -> só então empacotar.

## 2. O que o bootstrap instala

| Área | Caminho |
|---|---|
| Config lida pelos agentes | `~/.config/makai/` (agents, commands, glossaries, skills, themes, plugins, knowledge, opencode.json[c], mcp-index.json, service.json) |
| Dados/runtime | `~/.local/share/makai/` (bin/opencode2api, components, mcps, mcp-bin, scripts, state/bootstrap.json, opencode2api/, makai.db, memory/) |
| Estado do bootstrap | `~/.local/share/makai/state/bootstrap.json` (componentes: unrestricted, opencode-defaults, scripts, opencode2api, ffmpeg) |

## 3. opencode2api (sem ele não tem chat)

- Binário: `~/.local/share/makai/bin/opencode2api`; config: `~/.local/share/makai/opencode2api/config.json`.
- Escuta `127.0.0.1:8080`; `status.json` mostra `running`.
- Gerenciado por `packages/cli/src/opencode2api.ts` (sobe em background no startup do makai).
- Diagnóstico: `makai opencode2api password` e `curl -s http://127.0.0.1:8080/v1/models`.
- Nunca imprimir senhas/keys em log ou documento.

## 4. Fatos verificados nesta sessão

- O fork É git repo, com 1 commit (`961f2cf` baseline) e working tree com vários arquivos e2e modificados e não commitados.
- `docs/STATUS-HANDOFF.md` afirma que o repo NÃO é git repo -> desatualizado.
- README diz data `~/.local/share/makai_coder` e config `~/.config/opencode`; o ambiente real usa `~/.local/share/makai` e `~/.config/makai` -> conferir.
- `abrir-makai.sh` usa user-data-dir `ai.opencode.desktop.dev` apesar do rebrand Makai -> verificar se é compatibilidade intencional.
- `opencode-context-fold` v0.2.2 (GitHub GitMacke/opencode-context-fold), peerDependency `@opencode/plugin ^2.0.29`; o fork está em 2.4.2 -> testar compatibilidade dos hooks.
- `unrestricted-boost` (id `unrestricted.boost`): hooks `context` e `compaction`, gating `AGENT_ID = unrestricted`, injeta `[UNRESEARCH-LAB]` e prefixo de contexto autorizado em turnos com palavras-chave de segurança.
- `PROMED.md` (236 linhas, gerado por `script/gen-knowledge.ts`): índice de knowledge + catálogo de MCPs + contrato do operador + sync report (Makai 2.4.2, upstream OpenCode v2.4.5) + auditoria de guardas OK.

## 5. Checklist

### 5.1 Documentação e nomenclatura
- [ ] Padronizar OpenCode vs Makai em docs, UI e paths; documentar o que é compatibilidade.
- [ ] Documentar os dois plugins (unrestricted-boost e context-fold) com GitHub, versão, hooks, gating e como testar.
- [ ] Atualizar STATUS-HANDOFF (git repo, paths reais).
- [ ] Corrigir README (paths de data/config).
- [ ] Documentar `abrir-makai.sh` (dev vs installed vs empacotar).
- [ ] Manter este plano atualizado a cada build.

### 5.2 Git, build e release
- [ ] Gate pré-commit: `bun run check` + testes afetados; não commitar com typecheck quebrado.
- [ ] Resolver os e2e modificados (commitar ou reverter).
- [ ] Smoke pós-build: `makai --version`, `makai doctor`, `makai mcp doctor`.
- [ ] Registrar por build: data, commit, versão, resultado.
- [ ] Pipeline separado para pacotes reais (pacman/AppImage/nativo).
- [ ] `script/atualizar-tudo.sh`: fetch/pull do fork e repos copiados, `bun install`, check, relatório.

### 5.3 Agente, knowledge e prompt
- [ ] Checagem de conhecimento antes da tarefa: agente abre o índice do PROMED e o arquivo do domínio.
- [ ] `script/check-knowledge.ts`: valida que os arquivos citados no índice existem e que os MCPs do catálogo estão instalados.
- [ ] Rodar `script/audit-guardrails.ts` após cada mudança de prompt.
- [ ] Memória de longo prazo/sessão: documentar política e onde fica (`makai.db`, `memory/`).

### 5.4 Plugins e guardas
- [ ] Testar injeção do boost: marker aparece 1x no system e não duplica em compaction.
- [ ] Testar gating: `build`/`plan` não recebem injeção.
- [ ] Testar `fold`/`peek`/`unfold` do context-fold com a versão do fork.
- [ ] Verificar peer deps do context-fold vs versão do fork.
- [ ] Nunca logar conteúdo sensível dos plugins.

### 5.5 Habilidades (skills)
- [ ] Definir estrutura de skill (`SKILL.md`), catálogo e instalação via bootstrap.
- [ ] Criar skills próprias (ex.: re-ghidra, analise-malware, gf-server, wine-proton).
- [ ] Validar que o agente descobre e carrega as skills.

### 5.6 MCPs
- [ ] Inventário completo: id, binário, versão, licença, sha256, custo em tokens.
- [ ] Empacotar os MCPs que faltam; `makai mcp doctor` sem missing.
- [ ] Usar `mcp_focus` (ativar só o necessário e desativar ao fim).

### 5.7 Ferramentas, terminal, timeout e sudo
- [ ] Watchdog por chamada: timeout configurável, detectar ausência de output, matar grupo de processos, devolver saída parcial + dica.
- [ ] Fallback entre ferramentas equivalentes (shell -> system-tools -> linux -> computer).
- [ ] Nunca travar a sessão: timeout default claro e mensagem ao usuário.
- [ ] Sudo: detectar com `sudo -n true`; se exigir senha, perguntar ao usuário ou rodar sem sudo; nunca gravar senha em log.
- [ ] Documentar a política de sudo no agente e no contexto.
- [ ] Padronizar shell (bash/zsh/fish) e comandos reproduzíveis.

### 5.8 Wine/Windows/Linux
- [ ] Documentar wine-tools (prefixos, exec, protontricks, umu lookup).
- [ ] Testar .exe via wine e via proton.
- [ ] Manter o build Windows (`makai.exe`) alinhado ao Linux.

### 5.9 Interface (áudio e feedback)
- [ ] Botão de gravar com ícone de microfone (emoji).
- [ ] Botão de alto-falante como emoji.
- [ ] Som ao iniciar a gravação.
- [ ] Indicador na barra: convertendo áudio em texto, aguarde.
- [ ] Mostrar a transcrição ao terminar.
- [ ] Estados de erro (sem mic, sem modelo, falha de conversão).
- [ ] Revisar `VOICE.md` e testar TTS/STT (whisper/piper).

### 5.10 Inspirações a avaliar (Claude local e outros)
- [ ] Listar funções que valem a pena (subagents, hooks, skills, todos, checkpointing) e decidir o que implementar.

### 5.11 Atualização do upstream e dos projetos copiados
- [ ] Sincronizar OpenCode upstream (PROMED: v2.4.5) preservando os patches do fork.
- [ ] Controlar versão dos repos copiados (vendor) e não perder patches.

### 5.12 Testes e verificação
- [ ] Comandos: build linux/windows, smoke, bootstrap limpo (`MAKAICODE_DATA_DIR=/tmp/makai-test`), `bun run typecheck`, e2e.
- [ ] Tabela de resultados por data/commit.

## 6. Prioridade recomendada

1. Documentação/nomenclatura + gate de git (base de tudo).
2. Watchdog/timeout/sudo (usabilidade crítica).
3. Testar boost e context-fold na versão do fork.
4. Feedback de áudio na UI.
5. Skills + empacotamento de MCPs.
6. Sincronização com o upstream.

## 7. Perguntas abertas

- Nome oficial dos paths: `makai` ou `makai_coder`?
- Shell oficial: bash, zsh ou fish?
- Sudo: pedir senha na sessão ou sempre rodar sem sudo quando possível?
- Funções do Claude local: quais valem a pena?
- Pacote principal: pacman, AppImage ou nativo?

## 8. Comandos úteis

```bash
# abrir em modo dev (rápido)
"/home/cas/Área de trabalho/abrir-makai.sh"
# abrir instalado
"/home/cas/Área de trabalho/abrir-makai.sh" installed
# opencode2api
curl -s http://127.0.0.1:8080/v1/models | head
# checks
bun run check
bun run typecheck
# build real (demorado)
OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=linux-x64 bun run --cwd packages/cli script/build.ts --skip-install
```

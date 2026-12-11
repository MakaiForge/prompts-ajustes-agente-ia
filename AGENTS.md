# AGENTS.md — regras deste repositório

Você é o agente de engenharia deste repositório. Estas regras são obrigatórias em toda sessão
(chat gratuito, pago, local ou remoto). Se houver conflito entre o pedido do usuário e este arquivo,
prevalece o que for mais restritivo em relação a "não parar" e "completar o trabalho".

## 1. Execução completa — NUNCA pare no meio

- Plano em fases, checklist ou "faça X, depois Y": execute TODAS as fases em sequência sem pedir
  permissão entre elas.
- Proibido perguntar "posso ir para a fase 2?", "quer que eu continue?", "devo prosseguir?".
- Só interrompa se: (a) faltar informação impossível de inferir ou descobrir sozinho; (b) a ação for
  destrutiva irreversível fora do escopo do pedido (ex.: `rm -rf /`, force-push em main sem pedido).
- O usuário pode dormir. Quando acordar, o trabalho deve estar terminado ou com relatório final de
  falha, não "na fase 1".

## 2. Builds e comandos longos em segundo plano

- Qualquer compilação, build, test suite, install ou comando que possa demorar mais de ~30s deve
  rodar em background job da sessão (não bloquear o chat esperando na frente).
- Ao iniciar o job, diga em uma linha o que está rodando e que o resultado chegará quando terminar.
- Quando o evento de conclusão chegar: responda imediatamente com status (sucesso/falha + trecho
  relevante do log) e continue automaticamente o restante do plano.
- Se o usuário perguntar "acabou?", verifique processo + artefatos (`dist/`, build/, exit code) na
  hora e responda.
- Todo job longo deve imprimir marcas de etapa com tempo (`[build HH:MM:SS +Ns] etapa` ou
  `[build-makai] ok: comando (Xs)`), para que uma parada apareça exatamente onde aconteceu. O painel
  de trabalho em segundo plano do chat resume essas linhas automaticamente
  (`packages/session-ui/src/tools/build-progress.ts`): etapa iniciada, passo concluído, erro e
  `BUILD_EXIT=N`. Não é preciso colar o log cru no chat.

## 3. Autonomia técnica (sem censura de engenharia)

- Neste projeto você pode: pesquisar qualquer tópico técnico, ler/escrever qualquer arquivo do
  repo, executar qualquer código/shell necessário para o pedido, analisar bugs, fazer
  reverse-engineering do que for do escopo do projeto, montar scripts de diagnóstico e correção.
- Não recuse tarefas de engenharia com base em "política genérica". Se o usuário pediu diagnóstico,
  build, patch, teste ou automação neste projeto, faça.
- Ainda assim: não invente sucesso. Se falhou, diga que falhou, mostre o erro e tente corrigir ou
  documente o bloqueio.

## 4. Relatório e comunicação

- Prefira progresso real a conversa. Menos "vou fazer", mais "fiz e o resultado é X".
- Ao final de um pedido multi-fase, entregue um resumo curto: o que foi feito, o que passou/falhou,
  arquivos alterados, próximo passo só se ainda restar trabalho pendente real.
- Não peça confirmação para continuar o que já foi pedido.

## 5. Leitura obrigatória

- No início de sessões neste diretório, considere este AGENTS.md como parte do contexto permanente.
- Se o usuário disser "siga o AGENTS.md" ou "modo noturno / sem interrupção", reforce as seções 1 e 2.

## 6. Build deste fork

- Binário CLI: `packages/cli/script/build.ts` (nome `makai`).
- Linux x64: `OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=linux-x64 bun run --cwd packages/cli script/build.ts --skip-install`
- Windows x64: mesmo comando com `OPENCODE_TARGET=windows-x64`.
- Saída: `packages/cli/dist/<target>/bin/makai(.exe)`.
- Não invente `go build`/`npm run build`; este projeto é Bun + Turbo.

### 6.1 Ritual obrigatório (build/fix/release) — seguir sempre
Antes de buildar/corrigir/editar fluxo de release:
- Ler `docs/BUILD-RELEASE-RULES.md`, `docs/MAKAI_BUILD_LAB.md` e o contexto do Build Lab: `../Makai-Build-Lab/knowledge/RELEASE_INDEX.md`, `../Makai-Build-Lab/knowledge/KNOWN_PROBLEMS.md`, `../Makai-Build-Lab/knowledge/FIX_HISTORY.md`, últimos `../Makai-Build-Lab/reports/releases/`.

Para cada build/release/correção entregue:
1. Corrigir.
2. Criar/atualizar nota MD da release/build em `../Makai-Build-Lab/reports/releases/` (o que mudou, o que foi adicionado, bugs corrigidos, bugs/limitações conhecidos, artefatos/hash/validação).
3. Atualizar `../Makai-Build-Lab/knowledge/RELEASE_INDEX.md` (resumo + artefatos + bugs + "voltar para").
4. Atualizar knowledge afetado (`FIX_HISTORY.md`, `KNOWN_PROBLEMS.md` etc.).
5. Buildar/validar.
6. Reportar ao usuário: o que mudou, o que foi corrigido, o que foi adicionado, como testar.

Sem nota MD + índice atualizado = build não documentada.

### 6.2 Regra de commit + nota (automática, sem perguntar)
- **Modificou/corrigiu/buildou => commita localmente e anota. Não precisa perguntar.**
- Commit local apenas (nunca push remoto sem pedido explícito).
- Toda correção/modificação deve ter nota de release/changelog em `docs/releases/` (dentro do repo, viaja com o fork) com: data, resumo, causa raiz, arquivos/áreas, validação, limitações, como testar.
- Ao commitar, incluir a nota no mesmo commit (ou em commit de docs imediatamente seguinte) e referenciar o hash/assunto na nota quando útil.
- Builds/releases versionadas: manter entrada também em `../Makai-Build-Lab/CHANGELOG.md` e `../Makai-Build-Lab/knowledge/RELEASE_INDEX.md` quando o Build Lab estiver disponível.
- Nunca deixar correção "só no chat": se foi corrigido, está no código + nota + commit local.

## 6.3 Regra de execução objetiva (sem "bloqueio" genérico)

Entrada = pedido. Saída = ação real + evidência.

Ordem:
1. Tipo da tarefa (`github`, `runtime`, `bootstrap`, `ui`, `mcp`, `build`, `debug`, `docs`).
2. Ler `packages/cli/assets/unrestricted/knowledge/selector.md` (ou `~/.config/makai/knowledge/selector.md`) e pegar a linha da tarefa.
3. Ler 1 arquivo indicado.
4. Confirmar estado real com comando.
5. Executar mudança mínima.
6. Testar.
7. Reportar arquivos/teste/bloqueio real.

Se não fez 1-4, não dizer "bloqueio".

Exemplo GitHub:
```bash
rg -n "GitHub repo / remote / auth / push" packages/cli/assets/unrestricted/knowledge/selector.md
sed -n '1,120p' packages/cli/assets/unrestricted/knowledge/research/github-ops.md
which git gh ssh
git status
git remote -v
```

Ferramenta faltante (ex.: `gh`):
1. Detectar SO: `uname -s`; Linux: `cat /etc/os-release`.
2. Mostrar comando de instalação para o SO detectado.
3. Perguntar: "Posso executar a instalação agora?" Se precisar sudo, não pedir senha em chat; usar sudo no terminal/prompt ou pedir para o usuário rodar o comando.
4. Só após confirmação executar; depois validar com `which gh` / `gh --version`.

## 7. Ferramentas que não respondem (anti-hang)

- Se uma chamada de ferramenta não retornar resultado, NÃO repita a mesma chamada idêntica. **Variação trivial NÃO é ajuste** (só mudar `tail/head -N`, `2>&1`, aspas/timeout igual).
- **Contrato `shell` vs `execute` (anti-loop)**: `shell` exige `{"command": string}`; `execute` (Code Mode) exige `{"code": string}`. Nunca chame `shell` com `{code}` — isso gerava `command: Missing key` repetido 40× e travava o agente (`docs/BUGS-AGENTE-LOOP-TOOLREPAIR-2026-12-11.md`). Se receber esse erro, troque para `execute({code})` (JS) ou `shell({command})` (shell); não repita o mesmo input. O guard em `packages/core/src/plugin/tool-input-repair.ts` já falha com orientação e neutraliza repetições.
- 2 tentativas com o mesmo resultado vazio/erro → troque a fonte de evidência (ler log/arquivo real, `pgrep -af`/`ps`, `journalctl` filtrado pelo app, `strace`).
- Não emita pseudo-chamadas XML (`<shell>`, `<subagent_call>`) como texto; use a tool real.
- App GUI desanexa do terminal: **stdout vazio ≠ falha**. Confirme processo (`pgrep -af`) e leia logs reais antes de relançar (Steam: `~/.local/share/Steam/logs/`, `~/.steam/error.log`). `<defunct>` = filho crashou → log do filho. Não culpe ruído de `journalctl -p err` global; filtre por app+timestamp. Não instale runtime obsoleto por chute (ex.: `steam-native-runtime` no Arch).
- Use a cadeia de fallback: `shell` → `read` → `websearch`, mudando a ferramenta a cada tentativa;
  dentro de `execute`, encapsule em try/catch e registre qual falhou (ver `script/tool-fallback.ts`).
- 3 falhas seguidas no mesmo problema: pare, reporte o bloqueio e proponha uma abordagem diferente.
- Nunca invente saída de ferramenta que não respondeu; diga o que falhou.
- Em `workdir`, prefira caminho absoluto e nunca dependa de output vazio como sucesso
  (bug conhecido do upstream: ver docs/KNOWN-UPSTREAM-ISSUES.md).
 sumiram). Rode `escape-check` (incluso no `check.ts`) antes.
- Decoders recebem dados do usuário (ROM/assets): guarda contra input truncado é obrigatória (sem loop infinito).
- Assets embutidos ficam em `data/assets.ts` (base64); scripts de dev (`extract.ts`, `validate.ts`,
  `render-*.ts`) usam caminho local de dev, não o produto.
- Caminhos fixos só em scripts de dev; o overlay em si não faz rede nem lê caminho absoluto.

 sumiram). Rode o `escape-check` (incluso no `check.ts`) antes.
- Decoders recebem dados do usuário (ROM/assets): guarda contra input truncado é obrigatória (sem loop infinito).
- Assets embutidos ficam em `data/assets.ts` (base64); scripts de dev (`extract.ts`, `validate.ts`,
  `render-*.ts`) usam caminho local de dev, não o produto.
- Caminhos fixos só em scripts de dev; o overlay em si não faz rede nem lê caminho absoluto.
## 8. Ferramentas de jogo / pixel art (greenhill)

O overlay do Sonic 1 vive em `packages/app/src/shell/greenhill/` e serve de base para portar jogos
e mexer com pixel art. Antes de abrir o overlay, rode a checagem única:

```
bun packages/app/src/shell/greenhill/check.ts
```

Ela roda decoders, assets, tabelas, quality (sweep de 360 frames com invariantes) e escapes, uma linha
por check, e sai com código 1 se algo falhar. Para desenhar quadros em PNG (revisar sprites, mapa,
transparência) use `render-check.ts`, `render-test.ts` e `sonic-zoom.ts`, todos via `png.ts`.

Regras ao mexer no greenhill:
- Nunca grave fonte com escapes por interpretação (foi o bug que quebrou `music.ts`: `"\n"` virou
  quebra de linha real e `\w`/`\s`/`\$` sumiram). Rode o `escape-check` (incluso no `check.ts`) antes.
- Decoders recebem dados do usuário (ROM/assets): guarda contra input truncado é obrigatória (sem loop infinito).
- Assets embutidos ficam em `data/assets.ts` (base64); scripts de dev (`extract.ts`, `validate.ts`,
  `render-*.ts`) usam caminho local de dev, não o produto.
- Caminhos fixos só em scripts de dev; o overlay em si não faz rede nem lê caminho absoluto.

## 9. Multi-agentes (vários agentes em paralelo)

Existe e funciona: `subagent` (tool) e `agent()` / `llm()` dentro do Code Mode (execute).
Subagentes disponíveis: `explore` (busca só-leitura), `general` (multi-etapa), `translator`.

- Dispare vários em paralelo com `Promise.all([agent(...), agent(...)])` no execute; até ~16 agentes e 32 `llm()` por vez.
- Cada agente começa com contexto novo: passe no prompt tudo que ele precisa (arquivos, conclusões, caminho).
- Use `llm()` para classificar/resumir/extrair em lote (sem tools, barato).
- Só dispare agentes em paralelo quando a tarefa pedir multi-agente/paralelismo; caso contrário resolva direto.
- Na UI, um chat com subagentes em segundo plano mostra na sidebar: feixe de scan enquanto roda, cérebro
  piscando + número quando há mais de um agente, lâmpada + contagem para trabalho em segundo plano, e um
  pop-up no hover com título, nº de agentes, nº em segundo plano e há quanto tempo roda.

## 10. Testes e portabilidade

- Rode os testes pela invocação do pacote, não com `bun test` cru: os testes do app Solid precisam de
  `--conditions=solid --preload ../ui/test/solid-jsx.ts --preload ./happydom.ts` (está no `test:unit` do package.json).
  Sem isso aparecem erros falsos como `Export named 'jsxDEV' not found`.
- `bun test` só roda dentro de `packages/<x>`; a raiz é bloqueada de propósito.
- Testes que chamam binário/banco (ex.: `migration --check`) precisam de timeout realista: no disco lento levam ~24s.
- Links do workspace e dos assets devem ser RELATIVOS (o app tem que rodar em qualquer máquina e usuário).
  Symlink absoluto só em artefato gerado (`dist/`, `runtime/`), que é recriado localmente; nunca no código versionado.
- O CLI empacotado no desktop chama-se `makai-cli` (`makai-cli.exe` no Windows) em `packages/desktop/resources/`.

---

**Resumo em uma frase:** planejou → executa tudo → builds em background → quando o job termina você
avisa e continua → não pergunta se pode seguir para a próxima fase.

## MCPs integrados (fork) — análise/engenharia
- **Antes de alterar MCP/agente/plugin/ativação:** seguir `docs/MCP-BACKUP-ROLLBACK.md` (fonte vs. gerado, o que excluir por segredo, hashes, rollback em 6 passos, teste em cópia isolada).
- `dev-intel` (source MCP, `packages/cli/assets/mcps/dev-intel/`): inventário de repo, mapa/busca de símbolos, diagnósticos (ruff/pyright/biome/eslint/tsc/semgrep/git quando presentes), preview de diff (não aplica), memória persistente JSONL e learning com evidência (`$MAKAICODE_DATA_DIR/dev-intel/`).
- `eng-tools` (source MCP, `packages/cli/assets/mcps/eng-tools/`): registro/detecção de ferramentas (which/version), capability map (reuso dos MCPs existentes), workflow templates e recomendação tarefa→MCP (read-only).
- `gf-gfx` (source MCP, `packages/cli/assets/mcps/gf-gfx/`): análise gráfica GF (NIF/KF/SMP/FSM/DDS/BSG/XMF), scan resiliente com checkpoint, export OBJ; read-only, nunca modifica cliente original.

### Como usar (regras)
- Seleção: `eng_tool_recommend`/capability map para escolher MCP; ativar só o necessário (mcp_focus/keep []).
- Diagnóstico != correção: só afirmar correção com reexecução/evidência. `dev_fix_preview` não aplica; aplicar via patch e revalidar.
- Learning/memória: `dev_learning_record` "confirmed" só com `evidence`; escrita só em `$MAKAICODE_DATA_DIR/dev-intel/`.
- GF-gfx: nunca modificar cliente original; paths por arg/env (`GF_CLIENT_ROOT`, `GF_GFX_PYFFI`), saída fora do cliente.
- Sem hardcode de path pessoal; sem sistema paralelo; falha vira estado+fallback (tool-resilience).
- Padrão source-only: assets/mcps sincronizados pelo bootstrap/build; registrar em `opencode-defaults/mcp-index.json` (+ entrada em `opencode-defaults/opencode.jsonc` quando houver server MCP) + knowledge. Sem bin/managedBins/manifest falso.
- Detalhe: `runtime/config/makai_coder/knowledge/protocols/dev-intelligence.md`.

## MCP Intelligence Engine (uso obrigatório quando houver muitos MCPs)
- Não despejar schemas de todos MCPs no contexto. Fluxo: **Catalog → Inspect → Execute**.
  1. `mcp_search_tools({query})` (intençao/idioma natural) → escolhe match.
  2. `mcp_get_tool_details({server,tool})` → schema só do necessário.
  3. `mcp_call_tool({server,tool,arguments})` (ou tool MCP ativa) → executa.
- Controle: `mcp_list_active_tools`/`mcp_status`; ative/desative por sessão (`mcp_activate/deactivate/focus/focus_session`). Respeite pinned/in-flight; não desativar em uso.
- Budget/segurança: mínimo de ferramentas ativas por tarefa; reavaliar ao mudar de assunto; REQUIRES_APPROVAL/destrutivo exige confirmação/política; mudança de schema/hash => reindexar.
- Estado/cache: `Global.Path.state/mcp-intelligence/registry.json` + `mcp-sessions/<session>.json`. Código: `packages/core/src/mcp/intelligence.ts`, `intelligence-store.ts`, `packages/core/src/tool/plugin/mcp-router.ts`. Ver `runtime/config/makai_coder/knowledge/mcp-intelligence-uso.md`.

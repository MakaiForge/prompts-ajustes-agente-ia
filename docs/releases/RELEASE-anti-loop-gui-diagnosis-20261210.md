# Release note — anti-loop tool + diagnóstico GUI (2026-12-10)

## Resumo
Correção de instruções/guardrails para evitar loop de tool-calling (bash repetido / pseudo-XML) e diagnóstico cego de apps GUI (stdout vazio tratado como falha).

## Incidentes cobertos
1. **Loop de tool-calling**: modelo repetia `bash`/mesmo comando com variações triviais (`tail -N`) após resultado vazio; `tool-input-repair` bloqueava mas a mensagem não ensinava trocar de fonte de evidência.
2. **Diagnóstico GUI (Steam) falhou**: `timeout 15 steam ... | tail` vazio interpretado como falha; não leu logs reais (`~/.local/share/Steam/logs/`), não usou `pgrep -af`, confundiu ruído de `journalctl -p err` com a causa, sugeriu `steam-native-runtime` (obsoleto no Arch).

## O que foi corrigido
- `packages/core/src/plugin/tool-input-repair.ts`: mensagem de bloqueio agora orienta estratégia (não repetir variação trivial; trocar fonte de evidência; GUI stdout vazio é normal; citar pgrep/logs/journalctl filtrado). Lógica de contagem/threshold inalterada.
- `AGENTS.md` (raiz) §7: adicionadas regras de variação trivial, proibição de pseudo-chamada XML (`<shell>`, `<subagent_call>`), e checklist GUI (stdout vazio != falha, pgrep/logs reais, defunct, journalctl filtrado, sem `steam-native-runtime` no Arch).
- `packages/cli/assets/unrestricted/AGENTS.md` (+ espelho runtime): anti-loop reforçado com variação trivial, pseudo-XML, diagnóstico GUI desanexado e referência ao knowledge.
- `packages/cli/assets/unrestricted/knowledge/protocols/anti-loop.md` (+ espelho runtime): variação trivial, pseudo-XML, guards como autoridade, nova seção "Diagnóstico de app GUI / processo desanexado".
- `packages/cli/assets/unrestricted/knowledge/linux/gui-process-diagnosis.md` (novo, + espelho runtime): checklist de evidência para GUI/Steam (processo vivo, logs reais, journalctl filtrado, defunct, sem runtime obsoleto).
- `packages/cli/assets/unrestricted/knowledge/INDEX.md` e `selector.md` (+ espelhos runtime): indexação/seleção do novo knowledge.

## Validação
- `rg` confirma regras presentes nos AGENTS/anti-loop/knowledge novo (sem duplicação fora dos espelhos source/assets).
- `git diff --stat` limitado aos arquivos da correção (+ nota).
- Transpilação/sintaxe: alteração no tool-input-repair é string-only (sem mudança de lógica). (Teste de integração existente não asserta a string exata.)

## Limitações / riscos
- Regras de AGENTS/knowledge orientam o modelo, mas não garantem obediência total em modelos fracos; o tool-input-repair continua sendo o guardrail determinístico.
- `tool-input-repair` detecta repetição por input idêntico (após alias) — variações triviais que mudam o comando (ex.: `tail -20` -> `tail -40`) podem não ser a mesma chave; por isso a regra precisa estar no prompt/knowledge também.
- Não foi criado mecanismo novo de índice "always_load" (não existe esse schema no repo; carregamento segue AGENTS + selector/INDEX).

## Como testar
- Simular chamada repetida `bash` com mesmo input: deve receber mensagem com orientação estratégica (não só bloqueio).
- Prompt de diagnóstico Steam: agente deve consultar logs `~/.local/share/Steam/logs/` e `pgrep -af steam` antes de repetir `timeout 15 steam | tail`.
# Dev Intelligence / Engineering Toolkit (MCPs do fork)

## Quando usar
- **dev-intel**: entender repo, localizar código/símbolos, rodar diagnósticos, guardar memória/learning com evidência.
- **eng-tools**: descobrir ferramentas instaladas, mapear capacidades/MCPs existentes, escolher workflow/template, recomendar MCP por tarefa.
- **gf-gfx**: cliente Grand Fantasia (NIF/KF/SMP/FSM/DDS/BSG/XMF) — inventário/scan/export; read-only.

## Regras (obrigatórias)
1. **Diagnóstico != correção.** Só afirme correção após reexecução com evidência (exit code/saída/teste).
2. **dev_fix_preview não aplica.** Gera diff; aplicar só via edit/patch explícito e depois revalidar.
3. **Read-only no alvo.** dev-intel escreve só em `$MAKAICODE_DATA_DIR/dev-intel/` (memory/learning JSONL). gf-gfx nunca modifica o cliente original.
4. **Learning com evidência.** `dev_learning_record result=confirmed` só com `evidence` real; sem evidência vira `proposed` (validado=false).
5. **Sem sistema paralelo.** Reuse MCPs/ferramentas já existentes (linux/wine-tools/web-tools/web-dev/ghidra/gdb/rea/code-quality/computer etc.); não instalar/duplicar gerenciador.
6. **Seleção contextual.** Ative só MCPs necessários (`mcp_focus`/`keep: []` ao terminar). Use `eng_tool_recommend` quando houver dúvida.
7. **Sem hardcode.** Paths por env/arg (`GF_GFX_PYFFI`, `GF_CLIENT_ROOT`, `MAKAICODE_DATA_DIR`); nada de caminho pessoal.
8. **Falha não é silêncio.** Erro/timeout => registrar estado e fallback (tool-resilience).

## Fluxos rápidos
- **Repo**: `dev_audit_project` → `dev_repo_map`/search/symbols → `dev_diagnostics` → (fix_preview → patch manual → re-run) → `dev_learning_record` com evidência.
- **Web**: `eng_tool_recommend`/web-audit template → `web-tools`/`web-dev`/`code-quality`/`computer`.
- **Proton/Wine**: `wine-tools` + `makai-forger-proton` + `linux` (logs/GPU), confirmação antes de alterar prefixo.
- **GF gráfico**: `gf_gfx_inventory` → `gf_gfx_scan` (checkpoint) → `gf_gfx_nif_deep_batch` → `gf_gfx_nif_export_obj` → relatório.

# Release note — auditoria/correção first boot provisioning (2026-12-11)

## Resumo
Auditoria do fluxo de primeiro boot/bootstrap do Makai (source). Correções mínimas para lacunas comprovadas; sem refatoração paralela.

## Como o first boot funciona (evidência)
- Entry: `packages/cli/src/index.ts` dispara `bootstrapMakai({quiet:true})` no startup.
- Mecanismo: `packages/cli/src/bootstrap.ts` (`bootstrapMakai`) + manifesto `packages/cli/assets/manifest.json`.
- Assets: build empacota assets no binário (`virtual:makai-bootstrap-assets`, tar.gz) e também copia `packages/cli/assets` para `dist/<target>/assets`. `resolveAssetsRoot()` usa assets ao lado do binário ou extrai embedded para `<data>/bootstrap-assets/<hash>`.
- Fluxo: SCAN (verifica componentes) -> INSTALL/REPAIR (só faltando/quebrado/versão mudou) -> VERIFY; estado em `<data>/state/bootstrap.json`, progresso em `<data>/state/bootstrap-progress.json`.
- Destinos: config em `~/.config/makai` (ou `MAKAICODE_CONFIG_DIR`), dados em `~/.local/share/makai` (ou `MAKAICODE_DATA_DIR`).
- Recursos distribuídos: `unrestricted` (AGENTS/agentes/comandos/knowledge) e `opencode-defaults` (agents/commands/skills/scripts/glossaries/themes/plugins + opencode.jsonc/mcp-index.json/fallback) copiados para configHome; scripts/mcp-bin/mcps para dataHome; managed MCP config mesclado em `makai.json`.
- Idempotência: copyDir é recursivo/force (não apaga extras no destino); configs `makai.jsonc/opencode.jsonc/opencode.json/config.json` não são sobrescritas se já existem; syncMcps por fingerprint.

## Problemas comprovados e correções
1. **Race no primeiro boot (comprovado):** bootstrap era fire-and-forget mesmo sem state prévio (`index.ts`), podendo subir runtime antes de config/AGENTS/knowledge estarem copiados na instalação limpa.
   - Correção: no primeiro boot (sem `<data>/state/bootstrap.json`) o startup aguarda `bootstrapMakai()`; boots seguintes permanecem fire-and-forget.
2. **Verificação fraca de config-pack/agent-pack (comprovado):** `verifyComponent` verificava só files (config-pack) ou só dirs (agent-pack), sem cobrir dirs/files declarados no manifesto.
   - Correção: verifica files+dirs com o mesmo mapeamento de target do install (`opencode-defaults/`/`unrestricted/` strip).
3. **Diagnóstico de bootstrap limitado (comprovado):** `makai bootstrap status` não mostrava assets root nem presença de recursos críticos.
   - Correção: status mostra `assets_root` e checks de `AGENTS.md`, `knowledge/`, `INDEX.md`, `selector.md`, `opencode.jsonc`, `mcp-index.json`, `managed.json`, state.

## Não alterado (por evidência/risco)
- `tool-input-repair` não alterado.
- Arquitetura INDEX+Selector+Knowledge não alterada.
- Sem bootstrap paralelo; reaproveitado o existente.
- `copyDir` continua sem deletar extras do destino (preserva arquivos do usuário com nomes não colidentes).
- `mergeMcpIntoConfig`/modelo makai.json mantido (sem prova de quebra).

## Riscos remanescentes
- State existente porém corrompido/parcial não força await no startup (caso de borda; `makai bootstrap run` corrige).
- Knowledge distribuído e personalizações do usuário compartilham `~/.config/makai/knowledge/`: cpSync não apaga extras, mas sobrescreve arquivos de mesmo nome do pacote na reinstalação/atualização.
- `mergeMcpIntoConfig` grava MCPs gerenciados em `makai.json` separado do `opencode.jsonc`.
- Verificação de mcp-bundle/script-pack é por presença de diretório (não inventário completo).
- Testes de instalação limpa/atualização não executados aqui (usuário fará).

## Validação
- Revisão estática do fluxo real (`index.ts`, `bootstrap.ts`, `manifest.json`, `build.ts`, `discovery.ts/instruction.ts`, handlers bootstrap).
- Build linux-x64 anterior (antes deste patch) confirmou empacotamento de assets/defaults; é necessário rebuild para incluir estas correções de código.

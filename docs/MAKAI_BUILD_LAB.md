# Makai Build Lab (external)

Use o Build Lab externo antes de qualquer build de produção.

- Caminho: `../Makai-Build-Lab/`
- **Ler antes (obrigatório, toda sessão/build/fix):** `docs/PREBUILD_SYSTEM.md`, `prompts/PREBUILD_PROMPT.md`, `AGENTS.md`, `knowledge/RELEASE_INDEX.md`, `knowledge/KNOWN_PROBLEMS.md`, `knowledge/FIX_HISTORY.md`, últimos `reports/releases/`.
- Gate rápido: `./scripts/prebuild.sh quick`
- Auditoria manual: `./scripts/preflight.sh && ./scripts/validate-features.sh && ./scripts/audit.sh quick`
- Build CLI (após audit): `./scripts/build-cli.sh`
- Ritual de release/build (sempre): corrigir → criar `reports/releases/RELEASE-*.md` (mudanças/correções/adições/bugs/artefatos) → atualizar `knowledge/RELEASE_INDEX.md` → backup → build/validar → reportar ao usuário.
- Regras: ver `../Makai-Build-Lab/AGENTS.md`

O Build Lab é externo e **não deve ser empacotado** no app/binário/instalador.

## Regras críticas de pacote
- Todo pacote deve incluir Makai completo (agents/AGENTS/knowledge/tools/MCPs conforme manifest).
- `--skip-mcps` proibido em release. Desktop sidecar deve ser o CLI completo.
- Ver `docs/BUILD-INVENTORY.md`, `docs/BUILD-INDEX.md`, `docs/BUILD-RELEASE-RULES.md`.

## Windows (Linux + Wine)
- Ambiente Wine único: `../Makai-Build-Lab/tools/wine/setup-wine-env.sh --yes`
- Debug Wine: `../Makai-Build-Lab/tools/wine/wine-debug.sh <cmd>`
- Build Windows desktop no Linux: `../Makai-Build-Lab/scripts/build-windows-desktop-linux.sh`
- Prefixo fixo: `~/.local/share/makai-build-lab/wine-win64` (reutilizar sempre; não recriar vários).

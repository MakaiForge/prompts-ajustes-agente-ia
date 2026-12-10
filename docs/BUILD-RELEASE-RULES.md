# Makai — Regras de Build/Release (obrigatório)

## Regra de ouro
**Todo pacote deve conter o Makai completo.** Sem agents/knowledge/tools/MCPs/configs = não é Makai.

## Checklist antes de build (ritual obrigatório)
0. **Ler contexto antes de mexer**: `docs/BUILD-INDEX.md`, `docs/BUILD-RELEASE-RULES.md`, `../Makai-Build-Lab/knowledge/RELEASE_INDEX.md`, `../Makai-Build-Lab/knowledge/KNOWN_PROBLEMS.md`, `../Makai-Build-Lab/knowledge/FIX_HISTORY.md` e notas de release recentes em `../Makai-Build-Lab/reports/releases/`. Não construir/editar/corrigir no escuro.
1. `git status` / confirmar commit.
2. Sincronizar source -> assets:
   - `runtime/config/makai_coder/knowledge/` -> `packages/cli/assets/unrestricted/knowledge/`
   - agents/AGENTS/commands conforme manifest.
3. Validar `packages/cli/assets/manifest.json` (todo componente novo registrado).
4. `bun script/preflight.ts` (se disponível) / Build Lab `./scripts/prebuild.sh quick`.
5. Corrigir bug/problema encontrado (patch pequeno, causa registrada).
6. Build CLI **completo** (sem `--skip-mcps`).
7. Copiar CLI para sidecar do desktop (`packages/desktop/resources/makai-cli` e `.exe`).
8. Build desktop + pack (quando aplicável).
9. Validar artefatos (tamanho esperado, sidecar completo, startup, `--version`).
10. **Documentar release/build** (obrigatório):
    - criar `docs/releases/RELEASE-<versao-ou-build>-<data>.md` **dentro do repo** (viaja com o fork) com: o que mudou, o que foi adicionado, bugs corrigidos, causa raiz, bugs conhecidos/limitações, artefatos/hashes, validação, como testar.
    - quando o Build Lab estiver disponível, espelhar também em `../Makai-Build-Lab/reports/releases/` e atualizar `../Makai-Build-Lab/knowledge/RELEASE_INDEX.md`.
    - atualizar knowledge relevante (`FIX_HISTORY.md`, `KNOWN_PROBLEMS.md`, etc.) quando houver correção/risco.
11. **Commit local + nota (sem perguntar)**: modificou/corrigiu/buildou => commita localmente e garante nota em `docs/releases/`. Nunca push remoto sem pedido explícito.
12. Entregar ao usuário com resumo curto: o que mudou, o que foi corrigido, o que foi adicionado, como testar.

## Erro crítico (não repetir)
- Desktop foi empacotado com sidecar `makai-cli` de 282M enquanto CLI completo era 2.7G (MCPs embutidos ausentes no sidecar).
- Causa: sidecar antigo/menor em `packages/desktop/resources/` não substituído pelo CLI completo do build.
- Prevenção: nunca usar `--skip-mcps` em release; sempre copiar CLI completo para sidecar antes do pack desktop.

## AppImage / DEB / RPM / Pacman
- Todos recebem o mesmo conteúdo funcional (app + sidecar CLI completo + resources).
- **AppImage**: pode ficar grande; testar abertura/extração/startup; evitar libs duplicadas desnecessárias; manter metadata/desktop/icon corretos.
- **DEB**: validar dependências, instalação/remoção, caminho do binário/desktop entry.
- **RPM/Pacman**: validar deps/metadados e instalação limpa.
- **Flatpak**: quando habilitado, garantir acesso/finish-args e bundling equivalentes.

## Quando adicionar módulo/agente/tool/MCP
- Atualizar: source + manifest + `docs/BUILD-INVENTORY.md` + Build Lab knowledge.
- Não "só colocar no código": se não estiver no manifest/assets/pipeline, não entra no pacote.

## Comandos de referência
```bash
# CLI Linux completo
bun run --cwd packages/cli build -- --single

# copiar sidecar para desktop (após build CLI)
cp -f packages/cli/dist/cli-linux-x64/bin/makai packages/desktop/resources/makai-cli

# desktop
bun --cwd packages/desktop build
bun --cwd packages/desktop run pack
```

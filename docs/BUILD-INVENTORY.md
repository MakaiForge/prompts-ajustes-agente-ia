# Makai — Inventário de Build (o que DEVE entrar em cada pacote)

> Regra: **sem isso não tem Makai**. Todo pacote/release deve conter o Makai completo para seu alvo.
> Qualquer IA que adicionar módulo/agente/tool/MCP/knowledge DEVE atualizar este inventário e o manifest.

## 1) Componentes obrigatórios (funcionais)

| Componente | Fonte (repo) | Empacotado via | Obrigatório |
|---|---|---:|---:|
| CLI/TUI `makai` | `packages/cli/` | `packages/cli/script/build.ts` | sim |
| Agents (unrestricted/analista/redteam) | `packages/cli/assets/unrestricted/agents/` | manifest `unrestricted.files` | sim |
| AGENTS.md global | `packages/cli/assets/unrestricted/AGENTS.md` | manifest `unrestricted.files` | sim |
| Commands | `packages/cli/assets/unrestricted/commands/` + opencode-defaults | manifest | sim |
| Knowledge completo | `packages/cli/assets/unrestricted/knowledge/` | manifest `unrestricted.dirs` | sim |
| Skills | `packages/cli/assets/opencode-defaults/skills/` | manifest | sim |
| Plugins | `packages/cli/assets/unrestricted/plugins/` + opencode-defaults | manifest | sim |
| MCP assets/bundles | `packages/cli/assets/mcps/` + `scripts/` + `mcp-bin` | build.ts (`--skip-mcps` só para debug local) | sim em release |
| OpenCode2API | `packages/cli/assets/opencode2api/<platform>/` | build.ts | sim |
| Config defaults | `packages/cli/assets/opencode-defaults/` | manifest | sim |
| Temas | `packages/cli/assets/opencode-defaults/themes/` | manifest | sim |
| Desktop app (Electron) | `packages/desktop/` | electron-builder | sim (pacotes desktop) |
| Sidecar CLI no desktop | `packages/desktop/resources/makai-cli(.exe)` | copiar do CLI build completo | sim (pacotes desktop) |

## 2) Por tipo de pacote

| Pacote | O que inclui | Observação |
|---|---|---|
| CLI Linux (binário) | Bun+CLI+assets bootstrap (inclui MCPs) | arquivo grande (~GB) por embutir runtime+assets |
| CLI Windows (.exe) | idem Windows | idem |
| Desktop Linux AppImage | Electron+app+resources+`makai-cli` sidecar completo | **atenção tamanho/abertura** |
| Desktop Linux DEB | idem | atenção dependências e sidecar completo |
| Desktop Linux RPM | idem | atenção rpmbuild/deps |
| Desktop Linux Pacman | idem | atenção Arch |
| Desktop Windows (NSIS/zip) | idem Windows + `makai-cli.exe` | assinar quando houver cert |
| Flatpak | idem (quando configurado) | requer manifesto/finish-args próprios |

## 3) Regra crítica (bug a não repetir)

- **NUNCA** empacotar desktop com sidecar CLI menor/antigo (`resources/makai-cli` 282M) quando o CLI release é completo (2.7G).
- Antes do pack desktop: buildar CLI completo (sem `--skip-mcps`) e copiar para `packages/desktop/resources/makai-cli` (+ `.exe` Windows).
- `--skip-mcps` é **somente debug local**. Release = sem `--skip-mcps`.

## 4) Quando adicionar algo novo

Ao adicionar agent/tool/MCP/knowledge/comando/plugin:
1. colocar no source (`runtime/config/makai_coder/` ou `packages/cli/assets/...` conforme tipo)
2. atualizar `packages/cli/assets/manifest.json`
3. sincronizar assets de build
4. atualizar este inventário
5. rebuildar CLI + desktop sidecar + repack
6. registrar no `docs/BUILD-RELEASE-RULES.md` / Build Lab

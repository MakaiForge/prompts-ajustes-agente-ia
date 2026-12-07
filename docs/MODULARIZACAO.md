# Plano de Modularização / Organização

> Objetivo: tornar o Makai Coder mais seguro de manter, portar e validar em Linux/Windows/macOS/ARM, sem quebrar comportamento.

## Status

- [x] Diagnóstico inicial (gitignored/runtime/scripts hardcoded/duplicação)
- [x] Correção de lint bloqueador (`custom-elements.d.ts`)
- [x] `.gitignore` para artefatos locais
- [x] README inicial do fork
- [x] Portabilidade de paths antigos MakAI em `speech.ts`/`transcribe.ts`
- [x] Organização de scripts locais para `script/local/` com wrappers
- [x] Limpeza de backups `.opencode/*.bak*`
- [x] Bootstrap inicial de 1ª execução (`packages/cli/src/bootstrap.ts`)
- [x] opencode2api gerenciado em background + merge provider/modelos (best-effort)
- [x] Onboarding gráfico inicial no app
- [x] Tema Makai padrão no desktop/TUI
- [ ] Portabilizar `.opencode/opencode.jsonc` e MCP index (paths absolutos legados)
- [ ] Separar contratos internos vs experimentais (voz/MCP/codemode)
- [ ] Fechar matriz de validação por plataforma

## 1) Mapa de módulos (estado alvo)

| Módulo | Responsabilidade | Contrato público | Dependências permitidas | Status |
|---|---|---|---|---|
| `core` | sessão, config, providers, MCP, voz, estado | APIs/serviços internos estáveis | `util`, `schema`, `protocol` | Parcial |
| `server` | HTTP/API, handlers | rotas/handlers | `core`, `schema`, `protocol` | Parcial |
| `cli` | comandos, bootstrap, serviços locais, build | comandos/flags | `core`, `server` | Parcial |
| `app` | UI web, fluxo, voz UI | componentes/rotas | `ui`, `sdk`, `runtime` | Parcial |
| `desktop` | shell nativo, permissões, packaging | IPC/preload/APIs desktop | `app`, `core` | Parcial |
| `tui` | UI terminal | comandos/telas | `core`, `sdk` | Parcial |
| `sdk/plugin` | extensão/integração | tipos/SDK | `schema`, `protocol` | Parcial |

## 2) Fronteiras

- **Não cruzar UI -> internals do core** sem contrato explícito.
- **MCP/voz/codemode**: marcar experimental onde ainda não há garantia.
- **Scripts locais**: nunca hardcodar paths absolutos do usuário.
- **Artefatos locais**: não versionar (`runtime/`, `downloads/`, `.env.local`, backups).

## 3) Portabilidade

- Preferir `path.join`, `~` expandido, env vars (`MAKAICODE_*`/`OPENCODE_*`).
- Scripts shell: manter equivalente TS/Bun ou PowerShell quando possível.
- Validar Linux/Windows/macOS/ARM antes de marcar “pronto”.

## 4) Incrementos práticos (próximos)

1. Portabilizar `.opencode/opencode.jsonc` (remover `/home/cas/...`).
2. Adicionar `docs/` de contratos por módulo (MCP/voice/bootstrap).
3. Refatorar `bootstrap.ts` em submódulos (`state/extract/download/verify/events`).
4. Adicionar smoke tests mínimos por pacote crítico.
5. Definir matriz CI por OS/arch.

## 5) Critério de pronto por item

- Build/typecheck/lint passam.
- Sem paths absolutos pessoais.
- Sem artefato local versionado.
- Com docs de setup/validação.
- Com fallback/erro claro quando dependência opcional faltar.

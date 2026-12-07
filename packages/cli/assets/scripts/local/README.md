# Scripts Locais

Scripts de conveniência específicos do ambiente local deste fork. Não são garantia cross-platform.

## Scripts

| Script | Função | Observações |
|---|---|---|
| `abrir-novo-fork.sh` | Launcher local do fork com env/dirs XDG, tema e aliases | Usa `runtime/` local; assume Bun e estrutura do repo |
| `verificar-antiloop.sh` | Verifica plugins/configs anti-loop/anti-pausa | Depende de arquivos em `runtime/config/makai_coder/...` |
| `mcp-bin/gsd-mcp.sh` | Wrapper para MCP GSD local | Usa `MAKAICODE_TOOLS_DIR` ou `runtime/tools` |
| `mcp-bin/aleph-mcp.sh` | Wrapper para MCP Aleph local | Usa `MAKAICODE_TOOLS_DIR` ou `runtime/tools` |

## Variáveis comuns

- `MAKAICODE_PORTABLE_ROOT` — root do repo (auto-detectado pelos wrappers)
- `MAKAICODE_LEGACY_ROOT` — root legado opcional para migração de config/tts/stt
- `MAKAICODE_TTS_DIR`, `MAKAICODE_STT_DIR` — diretórios de modelos/ferramentas de áudio
- `MAKAICODE_TOOLS_DIR` — diretório de ferramentas locais/MCP
- `LOOPWATCH_*`, `THATCH_*` — comportamento anti-loop/dedup

## Portabilidade

- Escritos para bash/Linux.
- Em Windows, usar WSL/Git Bash ou criar equivalente TS/Bun/PowerShell.
- Antes de usar em outra máquina, revisar paths, permissões e dependências externas.

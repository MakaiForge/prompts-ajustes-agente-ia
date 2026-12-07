# Checklist de Validação

## Global (mínimo)

- [ ] `bun install` conclui no OS/arch alvo
- [ ] `bun run typecheck` passa
- [ ] `bun run lint` passa
- [ ] `bun run check` passa
- [ ] Smoke do fluxo principal do pacote alterado

## Binário / Primeira execução

- [ ] Build Linux gera `packages/cli/dist/cli-linux-x64/bin/makai`
- [ ] Build Windows gera `packages/cli/dist/cli-windows-x64/bin/makai.exe`
- [ ] `makai --version` funciona
- [ ] Primeira execução com `MAKAICODE_DATA_DIR` limpo cria `state/bootstrap.json` e `state/bootstrap-progress.json`
- [ ] `makai bootstrap status` reporta manifest/componentes
- [ ] `makai bootstrap run --force` é idempotente
- [ ] Falha/ausência de componente opcional não bloqueia componentes obrigatórios
- [ ] Porta ocupada sem `--port` faz fallback automático e sobe em porta livre
- [ ] `--port` explícito ocupado retorna erro claro

## opencode2api

- [ ] Binário/config/logs criados em `<DATA_HOME>/opencode2api/`
- [ ] `connection.json`/`status.json`/`provider-snippet.json` gerados
- [ ] Processo sobe em background e responde em `/v1/models`
- [ ] `makai doctor` mostra `opencode2api_*` ok
- [ ] Provider `opencode2api` mesclado no config do usuário quando seguro
- [ ] Modelos aparecem no Makai quando `/v1/models` retorna modelos
- [ ] `MAKAICODE_OPENCODE2API_DISABLE=1` impede auto-start

## Onboarding / Tema

- [ ] Primeira abertura mostra onboarding gráfico (desktop/app)
- [ ] Onboarding mostra status do opencode2api/WebUI/modelos e comandos de diagnóstico
- [ ] Tema **Makai** (`mytheme`) aparece no seletor e aplica fundo sólido (não transparente)
- [ ] Tema default em instalação nova é Makai; tema salvo pelo usuário não é sobrescrito

## MCP

- [ ] `makai mcp status` funciona
- [ ] `makai mcp doctor` lista MCPs presentes/ausentes
- [ ] `state/mcp/managed.json` é gerado
- [ ] Servidor MCP stdio conecta e lista ferramentas (quando binário presente)
- [ ] Servidor MCP remoto conecta (quando configurado)
- [ ] Falha de um servidor MCP não derruba sessão/app
- [ ] Logs/estado permitem diagnosticar erro

## Voz / Áudio / Mic (experimental)

- [ ] `makai audio doctor` reporta ffmpeg/ffplay/whisper
- [ ] `/api/experimental/voice/models` responde com provider/credencial configurados
- [ ] `/api/experimental/voice/session` cria sessão/transporte
- [ ] Permissão de microfone funciona no alvo (web/desktop)
- [ ] WebRTC/getUserMedia funciona no ambiente
- [ ] Fallback/erro claro quando falta credencial, mic ou rede
- [ ] Playback TTS usa fallback por OS quando player principal ausente

## Desktop / Browser

- [ ] App desktop inicia e carrega UI
- [ ] Permissões câmera/microfone no browser embutido funcionam
- [ ] Packaging gera artefato esperado para OS/arch
- [ ] Dependências nativas carregam (node-pty, ffi-rs, etc.)

## CLI / TUI

- [ ] CLI inicia e comandos básicos funcionam
- [ ] TUI abre e renderiza sem erros
- [ ] STT/TTS (se configurado) encontra binários/modelos por env/path padrão

## Matriz de suporte (realista)

| Plataforma | Status alvo | Mínimo para “pronto” |
|---|---|---|
| Linux x64 | suportado | Global + bootstrap + opencode2api + MCP doctor + CLI/Desktop smoke |
| Linux arm64 | best-effort | Global + CLI smoke |
| Windows x64 | suportado | Global + bootstrap + opencode2api + CLI/Desktop smoke |
| Windows arm64 | best-effort | Build/pack + smoke básico |
| macOS arm64/x64 | fora de escopo atual | não bloqueia release Linux/Windows |

## Evidência esperada

- Saída de `makai --version`, `makai doctor`, `makai mcp doctor`
- Conteúdo de `<DATA_HOME>/state/bootstrap.json` e `bootstrap-progress.json`
- Conteúdo de `<DATA_HOME>/opencode2api/connection.json` (sem vazar segredo completo em relatório público)
- Screenshot do onboarding e do tema Makai aplicado
- Log do fallback de porta (quando aplicável)

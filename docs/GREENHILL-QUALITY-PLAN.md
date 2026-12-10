# Plano: varredura do Sonic/greenhill e ferramentas de qualidade

Sessão Sonic referenciada: `ses_db099a055ffez71yrmaAxLKfmY` (projeto `/home/cas/Área de trabalho`,
greenhill em `packages/app/src/shell/greenhill/`, ~4.155 linhas + `data/assets.ts` 212 KB).
Última atividade ~9 min antes do início desta varredura.

## Varredura (resultados)

- **Links**: `@opencode/*` em `packages/*/node_modules` são symlinks para o workspace (nada de cópia);
  nenhum arquivo com hard link no código. Sessões/mensagens vivem no banco
  `~/.local/share/makai/makai-local.db` (tabelas `session_v2`, `session_message`, `session_part`), não em arquivos fixos.
- **Paths fixos**: só em scripts de dev do greenhill (`validate.ts`, `render-*.ts`, `sonic-zoom.ts`,
  `extract.ts`) e em testes. O código de produto usa assets embutidos (`data/assets.ts`).
- **Bug real**: `music.ts` tinha escapes corrompidos (`"\n"` literal, `\w/\s/\$` comidos) por uma escrita
  que interpretou o conteúdo. Já corrigido.
- **Quebra via URL**: não há fetch nem dados de rede no greenhill; o runtime usa só assets embutidos.
  Toda leitura de asset passa pelos decodificadores, que agora têm guarda contra input truncado.

## Execução

1. `greenhill-quality.ts`: render headless do jogo de verdade num framebuffer e checagem de
   invariantes (posição finita, dentro do nível, FPS estável, frame não vazio, determinismo) com
   relatório de falhas por frame. `greenhill-quality.test.ts` usa isso como teste de regressão.
2. `scripts/check-escapes.ts`: pega arquivos de código com string sem fim / regex sem fechar /
   `"\\d"` (escape comido) antes do build. Testado com os casos reais do `music.ts`.
3. `sonic-tools.ts` (registrado como tool `sonic` no core e documentado em AGENTS.md): `validate-data`
   (tamanhos dos assets e tabelas), `render` (PNG headless), `smoke` (N frames da simulação).
4. Docs: `README` do greenhill com as ferramentas novas e o fluxo de verificação.

## Verificação

`bun test packages/app/src/shell/greenhill` (regressão), `bunx tsc --noEmit` no app, e o check de
escapes rodando em todo o código do greenhill.

## Resultado
- `check.ts`: 5/5 ok (decoders, assets, tables, quality, escapes).
- `quality.test.ts`: 360 frames, 360 desenhados, ~7,2M pixels opacos, anims [0,2,5], destino determinístico.
- `escape-check.test.ts`: 5 testes; pega os dois bugs reais do `music.ts` e ignora comentários/templates.
- Prova de que o check não é vazio: com uma string quebrada injetada, `check.ts` sai com código 1.
- `tsc --noEmit` limpo em app e util.

## Pendências honestas
- `validate.ts` ainda tem caminhos fixos (`/tmp/s1extract/...`); `extract.ts`/`render-*.ts`/
  `sonic-zoom.ts` recebem caminhos por argumento ou usam padrões de dev. Não são código de produto.
- Não adicionei uma tool nativa nova em `core` nesta rodada: a lógica é `@opencode/util/escape-check`
  (compartilhável por qualquer tool) e o entry `check.ts` do greenhill.

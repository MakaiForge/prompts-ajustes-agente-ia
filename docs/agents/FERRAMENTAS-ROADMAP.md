# Roadmap de ferramentas nativas

## Objetivo
Catálogo vivo das ferramentas nativas (não-MCP) do Makai: o que temos, o que falta, por que cada uma
é útil, como será construída e seus limites. A ideia é ter uma suíte ampla e confiável para programar
qualquer coisa (site, jogo, sistema, Windows/Linux) sem depender de shell ad-hoc.

## Inventário atual (arquivos de tool)
```
artifact automation cd codemode-agents diff edit file-diff glob grep image-generate json machine mcp-events mcp-resource mcp-router-context mcp-router-format mcp-router opencode patch question read regex session-interrupt session-search shell skill sql subagent text todo video-generate webfetch websearch write
```
Legenda: ✅ temos · ➕ lote desta sessão · ⏳ planejado · ⛔ não vira tool (é projeto/agente/build)

## Como uma tool é adicionada (mecânica)
1. `packages/core/src/tool/plugin/<nome>.ts` com `name`, `Input` (Schema), `Output` e `Plugin`.
2. Registrar em `packages/core/src/plugin/internal.ts` (import + `XxxTool.Plugin`).
3. Se depender de serviço, incluir o `*.node` na lista `nodes` do `internal.ts`.
4. Exportar a lógica pura (ex.: `parseCsv`, `minifyCss`) e testar com `bun test`.
5. Documentar aqui + em `knowledge/protocols/tool-usage.md` (usar/parar/reportar).

## Princípios (para não virar bola de gato)
- **Pura e idempotente** quando possível → segura para retry/fallback.
- **Nunca silenciar erro**: retornar `{ ok: false, error }`, não fingir sucesso.
- **Limite de saída**: http 20k, sql 200 linhas, csv 1000 linhas, texto truncado com aviso.
- **Permissão**: sempre `Permission.assert({ action: name, resources: ["*"], ... })`.
- **Referência respondeu ou não**: vazio/`(no output)` = possível falha; tempo e timeout por tool
  (`packages/core/src/tool.ts`); nunca repetir chamada idêntica (`protocols/anti-loop.md`).
- **Fallback**: leitura → tool dedicada → shell → read → websearch; escrita com timeout = checar antes.
- **Teste**: função pura + `bun test` + typecheck do pacote antes de considerar pronta.

## Lacunas e lista extensa

### Dados e formatos
| Tool | Faz | Por que útil | Status |
|---|---|---|---|
| `json` | query/validate/format | inspecionar config/API | ✅ |
| `csv` | parse/format/query (delim. opcional) | planilhas, dados, tsv | ➕ |
| `yaml` | parse/stringify | config, k8s, docker-compose | ⏳ (lib `yaml` p/ correção) |
| `xml` | parse/format/xpath simples | SVGs, configs, feeds | ⏳ |
| `toml` | parse/stringify | Cargo.toml, configs | ⏳ |
| `ini` | parse/format | configs Win/Linux | ⏳ |
| `jsonl` | linhas JSON ↔ array | logs, datasets | ⏳ |
| `json-schema` | validar contra schema | contratos de API | ⏳ |

### Web e frontend
| Tool | Faz | Por que útil | Status |
|---|---|---|---|
| `html` | texto/links/tags/escape | analisar páginas, limpar | ➕ |
| `css` | minificar/comentários/urls | otimizar, inspecionar | ➕ |
| `http` | request GET/POST/PUT… | testar API, baixar | ➕ |
| `url` | parse/encode/decode | querystrings, paths | ⏳ |
| `markdown` | md → html | docs, sites | ⏳ |
| `svg` | info/otimizar | ícones, assets | ⏳ |

### Texto e código
| Tool | Faz | Por que útil | Status |
|---|---|---|---|
| `text` | diff/sort/unique/count/base64/case | manipular saída | ✅ |
| `regex` | test/replace/split | extrair/transformar | ✅ |
| `hash` | sha256/sha1/md5/sha512 (texto/arquivo) | checksum, integridade | ➕ |
| `uuid` | gerar/validar | ids | ⏳ |
| `slug` | normalizar p/ url | nomes de arquivo/rotas | ⏳ |
| `hex` | encode/decode | bytes ↔ hex | ⏳ |
| `semver` | parse/compare/range | versões | ⏳ |
| `cron` | parse + próximas execuções | agendamentos | ⏳ |
| `glob` | match de padrão | seleção de arquivos | ⏳ |
| `path` | join/normalize/relative | portabilidade | ⏳ |

### Segurança e cripto
| Tool | Faz | Por que útil | Status |
|---|---|---|---|
| `hmac` | assinar/verificar | webhooks, auth | ⏳ |
| `jwt` | decode (+verify com segredo) | depurar tokens | ⏳ |
| `password` | gerar senha | utilidades | ⏳ |
| `entropy` | estimar entropia | análise | ⏳ |

### Sistema, arquivos e mídia
| Tool | Faz | Por que útil | Status |
|---|---|---|---|
| `diff` | diff de arquivos | comparar versões | ✅ |
| `sql` | query no SQLite embutido | inspecionar estado | ✅ |
| `archive` | zip/tar list/extract/create | empacotar/distribuir | ⏳ (lib/executor) |
| `file-info` | tipo/tamanho/linhas | diagnóstico | ⏳ |
| `image-info` | dimensões/mime | assets | ⏳ |
| `audio-info` | metadata | assets de jogo | ⏳ |
| `color` | hex/rgb/hsl | UI, temas | ⏳ |

### Rede e utilitários
| Tool | Faz | Por que útil | Status |
|---|---|---|---|
| `ip` | parse/cidr | rede, logs | ⏳ |
| `dns` | lookup | diagnóstico | ⏳ (rede) |
| `math` | avaliar expressão segura | cálculo rápido | ⏳ |
| `date` | parse/format/timezone | logs, agendamentos | ⏳ |

## ⛔ O que NÃO vira tool
- **Criar um jogo/site inteiro**: é um PROJETO (agente + skills + várias tools), não uma tool.
- **Compilar para Windows**: é target de build do fork (`OPENCODE_TARGET=windows-x64`, AGENTS.md §6).
- **Deploy/publicação**: shell/CI, não tool nativa.

## Lotes (aos poucos, cada um testado)
- **Lote 1 (esta sessão)**: `hash`, `csv`, `html`, `css`, `http`.
- **Lote 2**: `url`, `uuid`, `slug`, `hex`, `color`, `math`.
- **Lote 3 (feito, exceto yaml)**: `xml`, `toml`, `ini`, `jsonl`, `markdown`. `yaml` fica pendente
  de uma lib real (`yaml`) instalada no repo; parser à mão erraria em anchors/aliases/multilinha.
- **Lote 4 (feito)**: `jwt`, `hmac`, `semver`, `cron`, `path`. (`glob` já existia como tool nativa.)
- **Lote 5 (feito)**: `archive` (zip/tar/gzip nativos do Bun/Node), `image-info`, `audio-info`, `ip`, `dns`.
- **Lote 3 completo**: `yaml` (lib `yaml@2.9.1` instalada no core) — anchors, aliases, multi-documento.

## Avatar 3D / VTuber (lote extra)
- Ferramentas: `glb-info`, `vrm-info`, `vrm-validate`, `mesh-info`, `bvh-info`, `blendshape-map`, `osc-decode`.
- Detalhes, regras de uso/limite/fallback e licença: `docs/agents/VTUBER-AVATAR.md`.

## Registro de decisões
- Cada lote termina com: typecheck do pacote, testes das funções puras e atualização deste doc +
  `knowledge/protocols/tool-usage.md` + backup em `backups/`.
- Nada de fallback cego entre tools de escrita; timeouts sinalizam idempotência (core `tool.ts`).
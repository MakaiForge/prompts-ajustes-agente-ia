# Bateria unica de analise (pre-build)

Um comando roda TODOS os analisadores, normaliza os achados, deduplica, ordena por
severidade, SUGERE a correcao e grava relatorio — antes de gastar tempo buildando.

## Comando

    bun run analyze                # repo inteiro: oxlint + ast-grep + semgrep + bugs
    bun run analyze:changed        # so o que voce mudou, com baseline (recomendado antes do build)
    bun run analyze:baseline       # grava o estado atual como baseline (adota o passivo)
    bun run analyze:full           # inclui typecheck (bun check por pacote)
    bun run analyze:changed:full   # o que voce mudou + typecheck por pacote, com baseline (bateria unica)
    bun run prebuild               # = analyze:changed:full (TODOS os analisadores, typecheck incluso)

Direto pelo script (mais opcoes):

    bun script/analyze.ts --paths a.ts b.tsx
    bun script/analyze.ts --changed [base]     # padrao HEAD
    bun script/analyze.ts --baseline           # so falha em achado NOVO vs analysis-baseline.json
    bun script/analyze.ts --update-baseline    # (re)grava o baseline
    bun script/analyze.ts --fix                # autofix seguro (exige --changed ou --paths)
    bun script/analyze.ts --strict             # warnings tambem reprovam
    bun script/analyze.ts --advisory           # nunca reprova (so relata)
    bun script/analyze.ts --json --top 40

## O que roda

| Ferramenta | Cobre | Config |
|---|---|---|
| oxlint | qualidade/anti-slop (1365+ avisos no fork) | .oxlintrc.json |
| ast-grep (4 configs) | padroes do projeto (rules, gui-plugins, effect-simplifications, dialog-size) | script/ast-grep/* |
| semgrep | seguranca (eval, new Function, execSync, innerHTML, dangerouslySetInnerHTML, segredo) | script/semgrep/makai.yml |
| typecheck | `bun check --no-script -b` no(s) pacote(s) dono(s) dos arquivos alterados (tsconfig certo de cada pacote; NAO usa o tsconfig da raiz, que puxaria docs/) | package.json de cada pacote |
| bugs | registry docs/agents/bugs/*.md | — |
| todo | TODO/FIXME/HACK/XXX nas linhas alteradas | — |

Achados sao normalizados em `{tool, file, line, col, severity, rule, message, fixable, suggestion}`.

Typecheck: o `--full` mapeia cada arquivo alterado ao seu pacote (subindo ate o `package.json`) e roda o
`typecheck` daquele pacote, parseando os blocos `<error file= line= column= code=TSxxxx>`. Assim o escopo
e o tsconfig sao os do pacote — nada de `tsc -b` na raiz varrendo `docs/opencode2api/` (que gerava ~129 mil
erros falsos por aliases `~/` quebrados em projetos vendored).

## Baseline (ratchet) — por que existe

O fork carrega passivo grande (~1365 avisos anti-slop + violacoes historicas). Sem baseline, todo
build "falharia" no que ja existia. Com `--baseline`, so achados NOVOS reprovam:

- 1a vez (`--update-baseline` ou `--baseline` sem arquivo): grava `docs/agents/analysis-baseline.json` e sai 0.
- Depois: mostra "N novo(s) / M total"; exit 1 so se houver erro novo (ou warning novo com `--strict`).

Chave do baseline = `arquivo#regra#mensagem` (sem numero de linha, para nao quebrar quando o codigo anda).

## Saidas

- `docs/agents/ANALYSIS.md` — relatorio legivel (todos os achados + correcao sugerida).
- `docs/agents/analysis.json` — mesmo conteudo em JSON (machine-readable).
- `docs/agents/analysis-baseline.json` — fotografia aceita para o ratchet.

## Exit codes

- 0: sem erro novo (avisos sao advisory por padrao).
- 1: erro novo (ou warning novo com `--strict`). Nunca 1 com `--advisory` ou ao gravar baseline.

## Camadas avancadas (opcionais, fora do prebuild)

### Mutacao (Stryker) — prova que os testes detectam regressao

    bun run mutation:compaction     # = stryker run em packages/core

- Config: `packages/core/stryker.config.json`.
- Alvo atual: `packages/core/src/session/compaction-manifest.ts`.
- Runner: `testRunner: "command"` (o runner nativo de Bun nao funciona no Bun 1.4.5 — ele le o stdout, mas o Bun escreve o sumario em stderr). O command roda os testes de compaction via `bun test` e o exit code decide o mutante.
- Limite obrigatorio: `thresholds.break = 99.9` — abaixo disso o comando FALHA.
- **Numeros honestos**: sem nenhuma supressao o arquivo da **94,49%** (359 mortos, 1 timeout, 21 sobreviventes). Os 21 sobreviventes foram auditados um a um e **todos sao equivalentes** (nenhum teste pode distingui-los: `>` vs `>=` com `length===n`, `?.` em objeto ja garantido, `if(path)` cujo `undefined` e filtrado por `uniq`, etc.).
- Com os 21 equivalentes documentados, o score de mutantes "matáveis" e **100%**. As 18 diretivas `// Stryker disable next-line <Mutator>` (16 linhas; a do `out` tem 3) trazem o motivo ao lado. Efeito colateral conservador: a diretiva age por linha e tambem oculta ~16 mutantes da mesma linha que os testes JA matavam — reduz o denominador sem inflar o numerador.
- Resultado reportado: **343 mortos + 1 timeout / 344 = 100,00%**, 0 sobreviventes, exit 0. O unico timeout e `i--` no laco FNV de `hash()` (loop infinito; timeout conta como detectado).

### Property-based (fast-check)

- Ja disponivel no repo (`fast-check`, catalog). Exemplo: `packages/core/test/compaction-manifest.property.test.ts` e `packages/core/test/compaction-manifest.kill.test.ts`.
- Gera entradas aleatorias e verifica invariantes (ex.: hash = FNV-1a independente; cap mantem os ultimos N; render nunca passa de maxChars). Foi assim que dois bugs reais do manifest apareceram.

### CodeQL (CI)

- `.github/workflows/codeql.yml`: `javascript-typescript`, `build-mode: none`, roda em push/PR de `dev`/`beta` + semanal. Ignora `docs/opencode2api/projetos`, `**/dist/**`, `**/node_modules/**`, `**/*.min.js`. Resultados vao para a aba Security do GitHub.

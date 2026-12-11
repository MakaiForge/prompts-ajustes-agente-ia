## Objetivo

Documentar o Vitest como um test runner moderno e nativo para Vite, projetado para oferecer velocidade superior ao Jest com suporte completo a ESM (ECMAScript Modules) e Hot Module Replacement (HMR) durante a escrita de testes. O Vitest é a evolução natural para projetos que já utilizam Vite como bundler, eliminando a necessidade de transformadores adicionais como Babel ou ts-jest.

## Conceitos-chave

- **Nativo Vite**: O Vitest usa a mesma pipeline de transformação do Vite (esbuild + Rollup) para executar testes, o que significa que a mesma configuração de aliases (`@/`), resolve de módulos e transformadores de TypeScript já definidos no `vite.config.ts` funciona automaticamente nos testes, sem configuração duplicada.
- **Velocidade instantânea**: Testes são executados em worker threads com suporte a watch mode com HMR — quando um arquivo é alterado, apenas os testes afetados são reexecutados (turbo regime), não a suite inteira. Benchmark interno mostra execução de milhares de tests em menos de 1 segundo após a primeira execução.
- **ESM completo**: Diferente do Jest, que exige transformação de ESM para CommonJS, o Vitest executa ESM nativamente via `esbuild`, suportando `import/export` sem configuração extra ou plugins de compatibilidade.
- **Global API vs import style**: O Vitest oferece APIs globais (`describe`, `it`, `expect`) automaticamente disponíveis quando `globals: true` está configurado, ou estilo explícito com `import { describe, it, expect } from 'vitest'` para árvores de importação mais claras.
- **Coverage integrado**: O Vitest usa `vite-plugin-istanbul` (ou `@vitest/coverage-v8`) para geração de relatórios de cobertura durante o teste runner, sem necessidade de um pacote separado como `jest --coverage`.
- **Mocking de módulos**: `vi.mock()`, `vi.fn()`, `vi.spyOn()` funcionam de forma similares ao Jest, mas integrados ao ciclo de vida do Vite para maior consistência com o ambiente de produção.
- **Testing utilities**: O Vitest inclui `@testing-library/vitest` como plugin opcional e possui suporte nativo a `vi.useFakeTimers()` para mock de `setTimeout`, `setInterval`, `Date.now()` e APIs de relógio do ambiente.

## Como funciona

1. O Vitest é inicializado pelo comando `vitest` (ou `npx vitest`), que lê a configuração do `vite.config.ts` ou `vitest.config.ts` (configuração separada opcional).
2. Os arquivos de teste são identificados pelo padrão padrão (`**/*.test.{ts,tsx,js,jsx}` ou configurável via `include`).
3. Cada arquivo de teste é executado em um worker thread do pool do Vite, utilizando a mesma configuração de transform (esbuild) aplicada ao bundle de produção.
4. Em watch mode, o Vite monitora mudanças nos arquivos de teste e de origem; ao detectar uma alteração, reexecuta apenas os testes relevantes (affect detection via HMR graph).
5. Os hooks de ciclo de vida (`beforeEach`, `afterEach`, `beforeAll`, `afterAll`) são executados no escopo do worker para garantir isolamento entre arquivos.
6. Ao final da execução, o Vitest exibe um reporter no terminal com pass/fail por arquivo, dif de assertions falhas, tempo por teste e cobertura (se habilitado).
7. Cobertura é gerada usando o engine V8 (Node.js built-in) via `@vitest/coverage-v8`, produzindo relatórios em html, texto, lcov e json.

## Ideias reutilizáveis

- **Configuração única para dev e teste**: Como o Vitest compartilha a configuração do Vite, aliases de paths (`resolve.alias`), plugins de CSS, env variables e transformadores de TypeScript são consistentes entre modo de desenvolvimento e teste — eliminando o problema clássico do Jest onde testes passam mas o build falha por caminhos diferentes.
- **Mocking de APIs do browser**: `vi.useFakeTimers()` combina com `vi.mock()` para testar componentes que dependem de `setTimeout`, `fetch` ou `localStorage` sem necessidade de jsdom setup explícito — o Vitest pode usar o environment `happy-dom` como alternativa leve ao jsdom.
- **Testes de componentes sem framework teste dedicado**: O Vitest pode ser configurado com `@testing-library/dom` (não React-específico) para testar componentes web vanilla ou lit-html de forma agnóstica.
- **Snapshot testing com arquivos `.snap` no git**: O Vitest suporta `vi.assert.matchSnapshot()` e guarda snapshots em arquivos `.snap` no diretório do teste, facilitando code review de mudanças na estrutura renderizada.
- **Integration com CI via flags de execução**: `--run` para execução sem watch mode em pipelines de CI; `--coverage` para gerar relatório; `--reporter=verbose` para output detalhado; `--reporter=json` para integração com ferramentas de análise.
- **Compartilhamento de contexto entre testes**: Use `vi.resetAllMocks()` em `afterEach` global (`vitest setup file`) para garantir que nenhum mock persista entre testes — padrão crucial para evitar falsos positivos em suites grandes.

## O que NÃO se aplica

- **Projetos que não usam Vite**: O Vitest é intimamente ligado ao ecossistema Vite. Projetos que usam webpack, rollup standalone ou esbuild puro como bundler não se beneficiam da integração nativa e devem considerar Jest ou outros runners independentes de bundler.
- **Browser E2E testing**: O Vitest é um test runner unitário/integration para Node.js ou jsdom/happy-dom. Não executa testes em um navegador real. Para E2E testing (navegação, fluxos completos do usuário), use Playwright, Cypress ou WebDriverIO.
- **Configuração legada de Babel**: O Vitest usa esbuild para transformação, não Babel. Projetos que dependem de plugins Babel específicos (ex.: transformação de decorators legacy, plugins de macros como babel-plugin-macros) podem precisar de migração para esbuild plugins equivalentes ou manter Babel apenas para o build de produção.
- **CommonJS como padrão de projeto**: Embora o Vitest suporte CJS por compatibilidade, ele foi projetado para ESM. Projetos que usam exclusivamente CommonJS (`require()/module.exports`) e não pretendem migrar para ESM não precisam do Vitest — Jest é mais adequado para esse cenário.
- **Mocking de módulos nativos do Node com complexidade extrema**: O Vitest `vi.mock('node:fs')` funciona, mas mockar APIs internas nativas do Node (como `child_process.spawn` ou `net.Server`) com comportamento assíncrono complexo pode ser mais trabalhoso do que no Jest devido ao ciclo de execução nos workers do Vite.

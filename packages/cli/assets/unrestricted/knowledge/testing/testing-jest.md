## Objetivo

Fornecer documentação estruturada sobre o Jest como test runner para projetos TypeScript/JavaScript, cobrindo sua arquitetura, configuração, API de testes e padrões de mocking. O Jest é o test runner padrão mantido pelo Meta (Facebook), amplamente adotado em projetos React e Node.js, e serve como base de referência para comparação com outras ferramentas de testing como Vitest e Playwright.

## Conceitos-chave

- **Test runner com paralelismo embutido**: O Jest executa testes em paralelo usando worker processes, o que reduz dramaticamente o tempo de execução em grandessuites de testes. Cada arquivo de teste roda em um processo separado (worker fork).
- **Simulação (mock) de módulos**: O Jest oferece `jest.mock()`, `jest.fn()`, `jest.spyOn()` e `jest.stub()` para substituir dependências reais por implementações controladas durante os testes.
- **Snapshot testing**: Mecanismo que serializa a saída de um componente ou valor e o compara com uma versão previamente salva em arquivos `.snap`. Útil para detectar regressões visuais e de estrutura sem assertions manuais.
- **Setup files e globals**: Arquivos de configuração executados antes de cada suite (`setupFiles`) ou antes de todos os testes (`setupFilesAfterEnv`), onde se configuram bibliotecas de matchers customizados (ex.: `@testing-library/jest-dom`).
- **Configuração por arquivo**: `jest.config.js` ou `jest.config.ts` no root do projeto define o ambiente de teste (`testEnvironment`: node/jsdom), os diretórios de busca (`roots`), transformadores (`transform`) e pattern de arquivos (`testMatch`).
- **Matchers embutidos**: `expect(value).toBe(...)`, `.toEqual(...)`, `.toHaveLength(...)`, `.toContain(...)`, `.rejects.toThrow()`, `.resolves.toBe(...)` — cobrem a maioria das asserções necessárias.
- **Descrição aninhada com describe/it**: `describe()` agrupa testes relacionados em blocos lógicos; `it()` (ou `test()`) define um caso individual. `beforeEach()`, `afterEach()`, `beforeAll()`, `afterAll()` gerenciam ciclo de vida.

## Como funciona

1. O Jest detecta todos os arquivos que correspondem ao padrão `testMatch` (por padrão `**/__tests__/**/*.[jt]s` e `**/?(*.)+(spec|test).[jt]s`).
2. Cada arquivo é transformado pelo transformador configurado (`babel-jest` ou `ts-jest`) para JavaScript compatível com a versão do Node em execução.
3. O ambiente de teste é configurado (`jsdom` para DOM browser, `node` para backend) antes da execução.
4. Os hooks de ciclo de vida (`beforeAll`, `beforeEach`) são executados na ordem da suite.
5. Cada `it()` é executado como uma função assíncrona independente; o Jest aguarda Promises resolvidas ou rejeitadas automaticamente.
6. Após cada teste, mocks são restaurados automaticamente (com `jest.resetAllMocks()` configurado).
7. Ao final, o Jest gera um relatório de cobertura (se `--coverage` habilitado) e um resumo de pass/fail com tempo por suite.

## Ideias reutilizáveis

- **Isolamento por teste**: Cada teste deve configurar seu próprio estado (via `beforeEach`) e limpar depois (via `afterEach`). Isso evita efeitos colaterais entre testes e garante reprodutibilidade.
- **Mock no nível mais granular possível**: Prefira mockar funções específicas (`jest.fn()` para uma função exportada) em vez de mockar módulos inteiros (`jest.mock('./module')`). Mocks mais granulares são mais legíveis e menos frágeis.
- **Test data factories**: Em vez de inline-literal objects nos testes, crie funções factory (`createUser({ role: 'admin' })`) que retornam objetos válidos com sobreposições opcionais. Isso reduz duplicação e torna os testes mais expressivos.
- **Assertion message explícita**: Sempre passe uma mensagem descritiva como segundo argumento em `expect(...).toBe(..., 'mensagem')` para facilitar o diagnóstico quando um teste falha.
- **Test files colocalizados**: Coloque os arquivos de teste ao lado dos arquivos de origem (`.test.ts` ao lado de `.ts`) para fácil localização, em vez de usar pastas `__tests__/` separadas.
- **Cobertura como guia, não comometa**: Use a cobertura de código (de `jest --coverage`) para identificar caminhos não testados, mas não ignore caminhos de erro e tratamento de exceções só para aumentar a métrica.

## O que NÃO se aplica

- **Testing de E2E em browser**: O Jest roda em Node.js e não pode interagir com um navegador real. Para testes que envolvem navegação, formulários reais ou JavaScript do lado do cliente em um browser, use Ferramentas como Playwright, Cypress ou Puppeteer.
- **Hot Module Replacement (HMR) para testes**: O Jest não oferece recarga em tempo real durante a escrita de testes. Para iteração rápida com HMR, o Vitest é a alternativa preferida.
- **ESM nativo sem configuração**: O Jest historically tinha suporte limitado para ESM (es modules). É necessário `babel-plugin-transform-esm-to-cjs` ou `ts-jest` com `esm` option para projetos que usam ESM como padrão.
- **Testes de integração com banco de dados ou rede**: O Jest é projetado para testes unitários rápidos. Embora possível, testar contra um banco de dados real ou API externa vai contra a filosofia de velocidade e isolamento do Jest. Para isso, use ferramentas com suporte a containers efêmeros (ex.: `testcontainers`).
- **Rendering de componentes React**: O Jest puro não renderiza componentes. Para React, é necessário `@testing-library/react` + `jsdom` environment + transformador de JSX. Em projetos React modernos, considerar Vitest como alternativa integrada.

## Objetivo

Documentar o Playwright como a ferramenta de teste end-to-end (E2E) da Microsoft para aplicações web modernas, cobrindo automação de browser multi-navegador, fixtures, page objects, network interception e testes de componentes. O Playwright automatiza Chromium, Firefox e WebKit com uma única API, sendo o padrão de facto para testing de integração e E2E em projetos React, Vue, Angular e aplicações web vanilla.

## Conceitos-chave

- **Multi-navegador cross-engine**: O Playwright controla navegadores reais (Chromium, Firefox, WebKit) via protocolo de automação nativo (CDP para Chrome, Firefox Remote Protocol, WebKit Remote Automation). Diferente do Selenium, não usa WebDriver — comunicação direta com o motor do browser, resultando em maior velocidade e confiabilidade.
- **Fixtures e contexto de teste**: O sistema de fixtures do Playwright (`@playwright/test`) permite definir setup/teardown reutilizável para browser contexts, páginas, autenticação, storage state, e dados mock de network. Fixtures são composáveis e heranças permitem criar fixtures customizados que extendem fixtures embutidos.
- **Auto-waiting**: Ao contrário de ferramentas mais simples que require explicit `waitForSelector` ou `sleep()`, o Playwright aguarda automaticamente que elementos estejam visíveis, estáveis e habilitados antes de interagir (`click()`, `fill()`, `selectOption()`). Isso reduz flaky tests causados por race conditions de rendering.
- **Page Object Model (POM)**: Padrão de organização onde cada página ou componente da aplicação é representado por uma classe TypeScript que encapsula seletores e ações (ex.: `LoginPage.fillEmail()`, `Dashboard.clickExport()`). Isso centraliza a lógica de seletores e evita duplicação entre testes.
- **Network interception e mock**: `page.route('**/api/**', route => route.fulfill({ ... }))` permite interceptar e mockar requisições de rede antes que cheguem ao servidor. Suporta respostas estáticas, delays simulados, erros HTTP e respostas dinâmicas baseadas na requisição.
- **Trace viewer e debugging**: O Playwright gera traces detalhados (screenshots, DOM snapshots, network logs, console output) a cada teste. O `trace viewer` (interface web) permite inspecionar passo a passo a execução do teste após uma falha, tornando o diagnóstico de bugs trivial.
- **Teste de componentes**: O `@playwright/experimental-ct-react` (e suportes para Vue, Svelte, Vanilla) permite testar componentes de forma isolada no DOM real do browser, sem precisar de servidor de desenvolvimento — bridging entre unit tests e E2E tests.

## Como funciona

1. A configuração é definida em `playwright.config.ts` no root do projeto, onde se especificam browsers alvo (`projects: [{ name: 'chromium' }, { name: 'firefox' }]`), diretório de testes (`testDir`), URL base (`use: { baseURL: 'http://localhost:3000' }`), e options de viewport, device scale, locale.
2. Arquivos de teste (`.spec.ts` ou `.test.ts`) são executados pelo CLI `npx playwright test`. Cada arquivo contém uma ou mais `test()` com `test.describe()` para agrupamento.
3. Antes de cada teste, o Playwright lança uma instância do browser em modo headless (ou headed para debug), cria um browser context isolado (incognito) e abre uma página nova. Após o teste, o contexto é descartado (todos os cookies, storage e state são limpos).
4. Fixtures declaradas no `test` object (global setup, per-test fixtures) são resolvidas na ordem de declaração antes da execução do teste e executamcleanup na ordem inversa.
5. Ações do teste (`page.goto()`, `page.click()`, `page.fill()`) são executadas sequencialmente com auto-wait embutido.
6. Se um teste falha, o trace é gravado automaticamente e pode ser aberto com `npx playwright show-trace trace.zip`.
7. Em CI, o Playwright instala browsers automaticamente (via `npx playwright install`) antes da execução dos testes, garantindo ambiente consistente.

## Ideias reutilizáveis

- **Fixtures customizadas para mocks de API**: Crie fixtures que interceptam rotas de API e retornam dados mockados (ex.: `mockAuth` que configura um storage state com token JWT válido; `mockProducts` que responde com JSON fixture). Isso permite testes E2E que não dependem de um backend real, acelerando a suite e eliminando flakiness de rede.
- **Page classes para screens críticas**: Defina classes TypeScript para cada screen principal (LoginPage, DashboardPage, SettingsPage) com métodos que representam ações do usuário. Testes ficam legíveis como narrativas: `await loginPage.loginAs('admin')` é muito mais expressivo que `await page.fill('#email', 'admin@test.com')`.
- **Data-driven testing com `test.each`**: Use `test.each([...])` para executar o mesmo teste com múltiplos conjuntos de dados (input combinations, permissões, roles). Reduz código boilerplate e aumenta a cobertura de cenários com mínimo esforço.
- **Visual regression com screenshots**: Capture screenshots em estados chave da aplicação (`page.screenshot()`) e compare com imagens baseline. O Playwright suporta `toHaveScreenshot()` assertion que compara pixels com tolerância de diff configurável — útil para detectar bugs de layout CSS.
- **Parallelism configurável**: O Playwright roda testes em paralelo por padrão (workers = número de CPUs). Em CI com recursos limitados, reduza `workers: 2` no config. Para testes com estado compartilhado (ex.: fila de e-mails), reduza a paralelização para o projeto ou suíte específica com `test.describe.configure({ mode: 'serial' })`.
- **Integration com CI/CD**: Use GitHub Actions, GitLab CI ou Azure Pipelines com Docker containers do Playwright (`mcr.microsoft.com/playwright:v1.40-focal`) para ambientes de CI consistentes sem necessidade de instalar browsers manualmente em cada runner.

## O que NÃO se aplica

- **Testes unitários de funções puras**: O Playwright é projetado para E2E e component-level testing no browser. Testar funções utilitárias, transformadores de dados ou lógica pura de negócio é desperdício de recursos — use Vitest ou Jest no lugar.
- **Testes de performance/regressão de benchmark**: O Playwright mede funcionalidade e comportamento, não métricas de performance (LCP, TTI, bundle size). Para regressão de performance, use ferramentas dedicadas como Lighthouse CI, WebPageTest ou Calibre.
- **API testing puro (sem browser)**: Embora o Playwright tenha `request contexts` para testar APIs HTTP diretamente, ele não é otimizado para testar endpoints de API sem frontend. Para API testing pura, considere ferramentas como Supertest (Node.js) ou Postman/Newman.
- **Substituição de testes de integração de módulos**: O Playwright testa o sistema inteiro em um browser real. Ele não substitui testes de integração que verificam a interação entre módulos específicos do backend sem o browser — para isso, use Vitest/Jest com `testcontainers` para serviços externos.
- **Cross-browser visual testing sem ajustes**: WebKit (Safari) renderiza CSS de forma diferente de Chromium. Screenshots comparativos entre browsers podem gerar false positives em diferenças de rendering que não são bugs (ex.: font metrics, scrollbar width). Sempre validar manualmente diffs visuais antes de marcar como regressão.

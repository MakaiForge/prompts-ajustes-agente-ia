## Objetivo

Apresentar padrões universais de testing que aplicam a qualquer projeto de software, independentemente do test runner ou framework específico. Este documento cobre a pirâmide de testes (unit, integration, E2E), estratégias de mocking, organização de testes por feature e práticas de Test-Driven Development (TDD) — servindo como referência base para decisões de estrutura de testes em projetos como MakaiCode e projetos futuros.

## Conceitos-chave

- **Pirâmide de testes (Test Pyramid)**: Modelo que define que testes unitários devem formar a base larga da pirâmide (maior quantidade, mais rápidos, mais baratos), testes de integração ocupam o meio (validam interação entre módulos/serviços), e E2E tests formam o topo pequeno (validam fluxos completos do usuário, são mais lentos e frágeis). A inversão da pirâmide (excesso de E2E, poucos unit) resulta em suites lentas e difíceis de manter.
- **Test-Driven Development (TDD)**: Ciclo RED-GREEN-REFACTOR: escreva um teste que falha (RED), implemente o mínimo código para fazê-lo passar (GREEN), refatore sem alterar comportamento (REFACTOR). TDD força pensamento sobre antes da implementação e garante cobertura mínima por design, mas pode desacelerar desenvolvimento em código exploratório inicial.
- **Testes unitários**: Testam a menor unidade atómica de código — uma função, um método, uma classe — em total isolamento. Devem ser determinísticos (mesmo input = mesmo output), rápidos (milissegundos) e não dependerem de I/O (database, rede, filesystem).
- **Testes de integração**: Validam que dois ou mais módulos funcionam corretamente quando combinados. Exemplos: um controller HTTP + service de domínio + repositório; ou uma consulta SQL real contra um banco de dados em memória (SQLite ou testcontainers).
- **Testes E2E (end-to-end)**: Simulam o fluxo completo do usuário pela aplicação — do clique no browser até a persistência no database. São os mais caros, lentos e frágeis, mas validam a experiência completa. Devem ser poucos e focados em jornadas críticos.
- **Estratégias de mocking**: Mock stub (substitui dependência com retorno fixo), Spy (intercepta chamadas e registra argumentos para verificação posterior), Mock object (falso completo com expectativas de chamadas), Fake object (implementação simplificada mas funcional — ex.: in-memory database que implementa a mesma interface que a real).
- **Arranjo de testes por feature**: Organizar arquivos de teste espelhando a estrutura de diretórios da aplicação (`src/features/auth/` → `tests/features/auth/` ou `src/features/auth/auth.test.ts`). Isso facilita localização e manutenção quando a feature muda — o teste está colocalizado com o código que valida.
- **AAA pattern (Arrange-Act-Assert)**: Padrão de estruturar cada teste em três seções claras: (1) Arrange — configura o estado inicial, dado e mocks; (2) Act — executa a operação sob teste; (3) Assert — verifica o resultado esperado. Mantém testes legíveis e previsíveis.

## Como funciona

1. **Planejamento da pirâmide**: Ao iniciar um projeto ou feature, defina quantos testes de cada camada são necessários. Regra prática: ~70% unit, ~20% integration, ~10% E2E. Ajuste com base na criticidade do fluxo — fluxos de pagamento ou autenticação merecem mais E2E tests do que utility functions.
2. **Redação do teste (TDD)**: Antes de escrever a implementação, crie o arquivo de teste com no mínimo um teste que descreve o comportamento desejado. Execute — deve falhar. Escreva a implementação mínima — deve passar. Refatore ambos os lados sem mudar a lógica.
3. **Configuração de mocks**: Identifique cada dependência externa (database, API, filesystem, relógio). Decida a estratégia: use Stub para valores simples, Spy para verificar interações, Fake para dependências complexas que precisam ser realista mas controladas (ex.: in-memory repo para testar queries).
4. **Execução e feedback contínuo**: Execute testes unitários a cada save no editor (watch mode). Execute testes de integração a cada commit. Execute E2E na pipeline de CI antes de merge em main. A velocidade do feedback determina a rapidez com que bugs são detectados.
5. **Manutenção**: Refatore testes junto com o código de produção. Um teste que não reflete o comportamento atual é pior que nenhum teste — ele gera falsa confiança. Atualize fixtures, page objects e page objects quando a interface muda.

## Ideias reutilizáveis para MakaiCode

- **Testes unitários para o shader preprocessor**: O módulo de preprocessor (`shader_compiler/`) tem lógica pura — transformação de strings, avaliação de condicionais, parsing de directives. Cada função (`strip_preprocessor_conditionals`, `eval_simple_condition`, `combo expansion`) pode ter testes unitários rápidos e determinísticos, sem Necessidade de browser ou GPU.
- **Testes de integração para a pipeline de renderização**: Um teste que carrega um scene.json simples, executa a pipeline com mock GPU context, e valida que a saída contém o número esperado de draw calls e vertices. Valida a integração entre scene loader, layer resolver e pipeline builder sem testar contra GPU real (caro e flaky).
- **Fixtures de shader WE**: Mantenha um diretório `tests/shader-fixtures/` com arquivos `.vert`, `.frag` e `.json` de cenas de exemplo que servem tanto para testes unitários quanto de integração. Fixtures versionados no git garantem reprodutibilidade.
- **Pattern de mock para GPU resources**: Para testes unitários do renderer, crie mocks leves para `wgpu GPUDevice`, `GPUBuffer`, `GPURenderPassEncoder` que registram chamadas (spy pattern) sem alocar memória de vídeo real. Isso permite testar a lógica de bind groups e pipeline state sem dependência de hardware GPU.
- **CI pipeline com divisão de caminhos**: Na pipeline de CI, execute testes unitários e de integração em paralelo (rápido, feedback < 30s). Execute E2E tests em uma etapa separada (mais lenta, feedback < 5min). Bloqueie merge apenas se ambas etapas passarem.
- **Mutation testing para aumentar confiança**: Após estabelecer uma base sólida de testes, use `stryker-mutator` ou equivalente para injetar bugs artificiais no código e verificar se os testes os detectam. Se um mutante sobrevive, o teste está incompleto. Comece com 10-20% do código mais crítico (preprocessor, pipeline core).

## O que NÃO se aplica

- **Testing de shaders compilados em GPU real**: O preprocessor opera em texto GLSL e gera WGSL. Testar o compilador não requer GPU real — um mock device é suficiente. O rendering propriamente dito (validação visual de pixels) requer GPU e é testado por E2E, não por testes unitários.
- **Testes de E2E para cada função utilitária**: Funções puras (como `replaceFuncUnary` no dialect rewriter) devem ter teste unitário, não E2E. E2E testing de utility functions é desperdício de tempo e recursos — testa o browser, não a lógica.
- **Mock de GPU para testes unitários em produção**: Não é prático mockar `wgpu` em código de produção. Mocks para GPU existem apenas em ambientes de teste para isolar a lógica de configuração de pipeline da dependência real com a API do GPU.
- **TDD para código exploratório ou prototype**: Quando o objetivo é explorar uma abordagem (ex.: testar um novo algoritmo de particionamento FBO), não aplique TDD rigorosamente — o design não está consolidado e testes seriam reescritos junto com a refatoração. Reserve TDD para código estável com requisitos claros.
- **Testes determinísticos para race conditions de GPU**: Operações de GPU são inerentemente assíncronas e não determinísticas (timing de command buffer submission). Testes que dependem de timing exato de rendering (`await sleep(16)` para 1 frame) são frágeis e não confiáveis. Valide resultados visuais com snapshots ou compare FBO contents via hash de pixels, não por timing.

## Objetivo

Documentar padrões universais de acesso a dados, incluindo arquiteturas ORM, estratégias de migration, otimização de queries, seeding de dados e gerenciamento de conexões — aplicáveis tanto a SQLite quanto PostgreSQL, com foco em aplicações desktop e backend JavaScript/TypeScript.

## Conceitos-chave

- **Repository pattern**: Camada de abstração entre a lógica de negócio e o acesso a dados. Cada entidade (User, Wallpaper, Shader) tem um Repository que encapsula todas as queries SQL. Isso permite trocar de SQLite para PostgreSQL sem alterar a lógica de negócio — somente a implementação do Repository muda.
- **Unit of Work**: Padrão que agrupa múltiplas operações de escrita em uma única transação. Se qualquer operação falhar, todas são revertidas (rollback). Garante consistência de dados e evita estado parcial corrompido.
- **Connection lifecycle**: Ciclo de vida de uma conexão com banco de dados: abrir → usar (read/write) → retornar ao pool ou fechar → eventualmente encerrar. Em Electron, conexões no main process vivem enquanto o app roda; no renderer, devem ser proxyadas via IPC.
- **Migration strategies**: Abordagens para evoluir o esquema do banco ao longo do tempo: 1) Migrations automáticas (Prisma/Drizzle), 2) Migrations manuais com SQL versionado, 3) Hybrid — migrations automáticas para dev + manuais para produção.
- **Seeding**: Inserção de dados iniciais (fixtures) no banco para desenvolvimento e testes. Dados como configurações padrão, usuários demo, categorias de wallpapers. Seeds são executados após migrations numa nova instalação.
- **Query optimization patterns**: N+1 queries (evitar carregar relações uma a uma em loop), índices seletivos (criar indexes em colunas usadas em WHERE/ORDER BY, não em colunas de baixa cardinalidade), paginação com cursor (cursor-based pagination > OFFSET para grandes datasets).
- **Connection management patterns**: Singleton conn no main process, request-scoped conn para cada query, ou pool compartilhado com limite máximo. Cada padrão tem tradeoffs de performance vs simplicidade.
- **Type safety com ORMs**: Prisma e Drizzle geram tipos TypeScript automaticamente a partir do schema do banco, eliminando a necessidade de tipar manualmente parâmetros e retornos de queries. Type guard em compile-time, não em runtime.

## Como funciona

1. **Repository pattern em prática**: Definir interface `IUserRepository` com métodos `findById(id)`, `create(data)`, `update(id, data)`, `delete(id)`. Implementar como `PrismaUserRepository` (usando Prisma) ou `SqliteUserRepository` (usando better-sqlite3). A lógica de negócio depende apenas da interface.
2. **Unit of Work**: Iniciar transação no início de uma operação composta (ex: criar wallpaper + metadados + tags). Executar todas as queries dentro da transação. Se uma falhar, fazer rollback. Se todas succeed, fazer commit. Em Prisma: `await prisma.$transaction([...])`. Em Drizzle: `await db.transaction(async (tx) => { ... })`.
3. **Migration process**: Na inicialização do app (main process): verificar versão atual do schema na tabela `_migrations`. Para cada migration pendente (arquivos SQL ou ORM migrations), ordenar por versão crescente e aplicar sequencialmente. Se uma falhar, parar e reportar erro (não aplicar as restantes).
4. **Seeder em 3 passos**: 1) Rodar migrations (criar tabelas). 2) Verificar se dados seed já existem (check por unique constraint ou count). 3) Inserir dados default se tabelas estão vazias. Em desenvolvimento, usar `prisma db seed` ou script npm customizado.
5. **Otimização de N+1**: Em vez de fazer `for (const wallpaper of wallpapers) { await getTags(wallpaper.id) }` (N+1 queries), usar JOIN ou carregamento eager: `await prisma.wallpaper.findMany({ include: { tags: true } })` — uma única query com JOIN.
6. **Cursor pagination**: Para listar wallpapers, usar `cursor` (ID do último item) + `take` (limit) em vez de `skip` (OFFSET). `skip` precisa contar e pular N rows; cursor usa index direto na coluna ordenada — muito mais rápido para grandes datasets. Ex: `await db.wallpaper.findMany({ cursor: { id: lastId }, take: 20, orderBy: { id: 'asc' } })`.
7. **Pool management**: Criar um pool singleton no main process ao iniciar o app. Configurar `max` conexões baseado na carga esperada (5-10 para app desktop). Compartilhar o pool via dependency injection para que todos os Repositories usem a mesma pool. Encerrar o pool quando o app fecha.

## Ideias reutilizáveis para MakaiCode

- **Repository para shader cache**: Um `ShaderCacheRepository` que abstrai se o cache fica em SQLite (local, simples) ou PostgreSQL (compartilhado, multi-user). A lógica de compilação de shader não precisa saber onde o cache está armazenado.
- **Unit of Work para efeitos em lote**: Ao aplicar múltiplos efeitos a um wallpaper, todas as operações (criar effect instances, atualizar camadas, escrever metadados) devem ser uma única transação — rollback automático se qualquer efeito falhar.
- **Seeding de configurações padrão**: Na primeira execução do MakaiCode Wallpaper Engine, seedar tabelas com presets de shader, configurações padrão de monitor e categorias de wallpaper (anime, nature, abstract).
- **Cursor pagination para workshop listing**: A aba Workshop na UI carrega centenas de wallpapers — usar cursor pagination para navegação eficiente, evitando o custo de OFFSET crescente em listagens grandes.
- **Singleton connection para renderer process**: O renderer Electron não deve abrir conexões diretas ao banco. Um singleton no main process gerencia a conexão e expõe métodos via tRPC proxy. Isso evita múltiplos handles no arquivo SQLite ou conexões excessivas ao PostgreSQL.
- **Automatic migration on startup**: Assim como apps Electron executam migrations ao iniciar, o MakaiCode pode rodar migration checks na inicialização do runtime — garantir que o schema de metadados do motor esteja sempre compatível com a versão do shader cache.

## O que NÃO se aplica ao nosso runtime

- **ActiveRecord pattern**: Pattern onde cada objeto de domínio tem métodos de persistência (save(), delete(), findById()) embutidos. Nosso runtime usa separação explícita entre entities puras (POJOs/structs) e repositórios — mais alinhado com Clean Architecture e mais testável.
- **Migrations reversíveis em todas as cases**: Nem toda migration é reversível (ex: DROP COLUMN com dados perdidos). Em produção, algumas migrations são one-way. Não tentar fazer `down()` para toda migration — ser explícito sobre quais são reversíveis.
- **Seeding em produção**: Seeds devem rodar apenas em ambiente de desenvolvimento/testes. Em produção, dados são criados por usuários reais, não por scripts de seed. Inserir seeds acidentalmente em produção pode criar dados duplicados ou configurações erradas.
- **Connection per request em app desktop**: Padrão de web apps onde cada HTTP request abriria e fecharia conexão. Em Electron apps, a vida útil é de um processo inteiro — pool singleton é a abordagem correta, não connection-per-request.
- **ORM-only approach para queries complexas**: Para queries que envolvem CTEs (Common Table Expressions), window functions ou junções complexas entre 5+ tabelas, SQL bruto (`$queryRaw` do Prisma ou `sql` do Drizzle) pode ser necessário. ORMs excelentes para CRUD simples, mas não substituem SQL em queries analíticas complexas.
- **Sharding para single-user desktop app**: Particionar dados em múltiplos bancos ou servidores não faz sentido para um wallpaper engine com dados de um único usuário num único computador.

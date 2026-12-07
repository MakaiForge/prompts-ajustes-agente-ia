## Objetivo

Documentar o uso de PostgreSQL como banco de dados externo com pooling de conexões, Prisma ORM e Drizzle ORM, incluindo estratégias de migration e padrões de acesso a dados para aplicações backend e Electron com necessidades de persistência robusta e escalável.

## Conceitos-chave

- **Banco cliente-servidor**: PostgreSQL roda como processo separado (servidor) que aceita conexões TCP via porta 5432. Diferente de SQLite, o banco é um serviço externo que deve estar rodando antes da aplicação conectar.
- **Connection pooling**: Pool de conexões reutilizáveis que evita o custo de abrir/fechar conexões TCP a cada query. Libraries como `pg` (node-postgres) com `pg-pool`, `Prisma` (seu próprio pool) ou `Drizzle` com `drizzle-orm/node-postgres` gerenciam o pool automaticamente.
- **Prisma ORM**: ORM baseado em schema-first com DSL declarativa em `schema.prisma`. Gera tipos TypeScript automaticamente a partir do schema. Migrations são gerenciadas por `prisma migrate dev` (desenvolvimento) e `prisma migrate deploy` (produção). Suporta queries raw, relações e migrations automáticas.
- **Drizzle ORM**: ORM type-safe que usa SQL branco (dot notation) em vez de DSL customizado. Integra-se diretamente com `drizzle-orm` + driver (pg, mysql). Migrations geradas por `drizzle-kit generate` e aplicadas por `drizzle-kit push/ migrate`. Mais próximo de SQL puro que Prisma, com better tree-shaking e menor overhead.
- **Migrations versionadas**: Ambos Prisma e Drizzle geram arquivos de migration numerados (timestamp ou sequential) que aplicam DDL incrementalmente. Cada migration contém `up` (aplicar) e `down` (reverter), garantindo reversibilidade.
- **Connection strings e variáveis de ambiente**: URL de conexão no formato `postgresql://user:password@host:5432/dbname` armazenada em `.env` ou variável de ambiente `DATABASE_URL`. Em produção, credentials nunca devem estar no código.
- **Schemas e namespaces**: PostgreSQL suporta múltiplos schemas dentro de um banco (público, auth, storage). Organização lógica de tabelas para aplicações complexas. Isolamento de permissões por schema.

## Como funciona

1. **Instalar PostgreSQL**: `brew install postgresql` (macOS), `apt install postgresql` (Debian/Ubuntu), ou Docker `docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=pass postgres`.
2. **Criar banco**: `createdb myapp` ou via psql: `CREATE DATABASE myapp;`.
3. **Conectar com Node.js**: Instalar `pg` (driver nativo) ou usar um ORM. Configurar connection string: `postgresql://user:pass@localhost:5432/myapp?sslmode=disable`.
4. **Configurar pool**: `new Pool({ connectionString: DATABASE_URL, max: 20 })` — limita conexões simultâneas para evitar sobrecarga do servidor. Em Electron, geralmente 5-10 conexões no máximo.
5. **Definir schema com ORM**: Prisma usa `schema.prisma` com model blocks; Drizzle usa `drizzle-kit` com `pgTable()` calls em arquivo TypeScript. O schema define tabelas, colunas, tipos, constraints e relações.
6. **Rodar migrations**: `prisma migrate dev` (Prisma) ou `drizzle-kit push` (Drizzle) aplicam mudanças ao schema do banco. Migration files são versionados no git para equipes.
7. **Executar queries**: ORM gera SQL automaticamente. Ex: `await db.user.findMany({ where: { active: true } })` (Prisma) ou `await db.select().from(users).where(eq(users.active, true))` (Drizzle).
8. **Fechar pool**: Na finalização do processo, chamar `pool.end()` (Prisma) ou `db.$close()` para liberar conexões e evitar vazamento de recursos.

## Ideias reutilizáveis para MakaiCode

- **Metadata server para compilação**: Um PostgreSQL leve (via Docker ou local) pode servir como backend para o MakaiCode Forge quando usado como ferramenta de batch compilation em servidor — armazenar resultados de compilação, status de shaders, logs de build.
- **Queue persistente com advisory locks**: PostgreSQL tem `advisory locks` que podem ser usados para coordenação entre múltiplos processos de compilação — evitar compilação duplicada do mesmo shader em workers paralelos.
- **Full-text search para assets**: Usar `tsvector` e `tsquery` do PostgreSQL para buscar shaders e assets WE por nome, descrição ou conteúdo de metadados — muito mais poderoso que `LIKE` do SQLite.
- **Audit log de execuções**: Tabela de log de execuções do MakaiCode (quando compilou, qual shader, quanto tempo, sucesso/falha) com PostgreSQL para análise histórica de performance e troubleshooting.
- **Integração com MakaiCode Forge deployments**: Se o MakaiCode Forge for distribuído como serviço, PostgreSQL pode ser o banco de dados padrão para gerenciar builds, assets e configurações de múltiplos ambientes.

## O que NÃO se aplica ao nosso runtime

- **Rodar PostgreSQL no mesmo processo que o renderer**: PostgreSQL é um servidor externo — não embutido no processo. Em Electron apps simples, a Complexidade de instalar/manter um servidor PostgreSQL local não compensa. SQLite é preferível para dados locais do usuário.
- **Overhead de servidor separado para single-user apps**: Para um wallpaper engine com um único usuário em uma máquina, iniciar um processo PostgreSQL separado é desnecessário. A sobrecarga de manutenção (backup, upgrades, monitoring) não justifica.
- **Migrations em tempo real no renderer**: O renderer Electron roda no processo de UI. Migrations de banco devem ocorrer no main process ou em um script CLI separado, nunca no renderer — bloquear a UI durante migração de schema é uma experiência ruim.
- **Sharding e replicação**: Para um app desktop single-user, particionar dados em múltiplos servidores (sharding) ou replicas de leitura é completamente desnecessário.
- **Migrations automáticas em produção sem controle**: Migrations automaticamente aplicadas (como `prisma migrate deploy` em production) são perigosas se não houver rollback plan. Sempre testar migrations em ambiente de staging antes de aplicar em produção.
- **Real-time subscriptions do MakaiCode core**: O runtime Rust do MakaiCode não precisa de listen/notify do PostgreSQL — comunicações internas usam canais Rust (mpsc) ou channels do effect graph, não mensagens de banco de dados.

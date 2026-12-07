## Objetivo

Documentar o uso de SQLite como banco de dados embutido (embedded) em aplicações Electron, com foco em conexão, migrações e práticas recomendadas para interfaces desktop que persistem dados locais sem servidor externo.

## Conceitos-chave

- **Banco embutido (embedded DB)**: SQLite é uma biblioteca C que implementa um servidor de banco de dados SQL completo, mas sem processo separado. O arquivo do banco reside diretamente no filesystem do usuário — não há daemon, porta ou configuração de rede necessária.
- **Arquivo único**: Todo o banco (esquema + dados + índices) é armazenado em um único arquivo `.db` ou `.sqlite`. Isso simplifica backup, portabilidade e versionamento do estado do usuário.
- **WAL mode (Write-Ahead Logging)**: Modo de escrita que permite leituras simultâneas durante escritas, reduzindo conflitos de bloqueio. Essencial para Electron apps onde o renderer e o main process podem acessar o DB concorrentemente.
- **PRAGMA directives**: Comandos de configuração do SQLite como `journal_mode=WAL`, `foreign_keys=ON`, `synchronous=NORMAL` que controlam comportamento de performance e consistência.
- **Connection pooling simplificada**: Diferente de PostgreSQL, SQLite não precisa de pool complexo — cada conexão é um handle para o arquivo. O desafio é gerenciar concorrência de escrita (file-level lock) e evitar múltiplas conexões simultâneas no mesmo arquivo.
- **Migrations com migrations table**: Controle de versão do esquema via tabela `_migrations` que registra quais scripts SQL já foram aplicados, permitindo evolução incremental do esquema sem perder dados do usuário.

## Como funciona

1. **Instalação**: SQLite vem embutido em Node.js (via `better-sqlite3` ou `sql.js`) — sem necessidade de instalar servidor ou driver nativo adicional no sistema do usuário.
2. **Abertura de conexão**: `new Database('path/to/app.db')` abre (ou cria) o arquivo. Em apps Electron, o caminho ideal é `app.getPath('userData')` para persistência entre sessões.
3. **Configuração inicial**: Aplicar PRAGMAs imediatamente após abrir: `PRAGMA journal_mode=WAL`, `PRAGMA foreign_keys=ON`, `PRAGMA synchronous=NORMAL` para balancear performance e segurança de dados.
4. **Execução de queries**: Em `better-sqlite3`, queries são sincronas e thread-safe por conexão. Preparar statements com `db.prepare(sql).run(params)` para evitar SQL injection e melhorar performance em loops.
5. **Migrations**: Na inicialização do app, verificar a tabela `_migrations`. Se não existir, criá-la. Para cada migration pendente (ordenadas por versão), executar o script SQL e registrar o nome na tabela.
6. **Concorrência**: SQLite usa file-level locking (lock de escrita). Em Electron, o main process deve ser o dono exclusivo da conexão; o renderer acessa via IPC/tRPC para evitar corrução por múltiplos handles no mesmo arquivo.
7. **Backup e recovery**: Copiar o arquivo `.db` para backup. Para recovery, o WAL mode garante que dados de transações parcialmente commitadas sejam aplicados ao abrir o DB novamente.

## Ideias reutilizáveis para MakaiCode

- **Cache de assets WE**: SQLite como backend de cache para metadados de shaders compilados, configurações de materiais e resultados de pré-processamento. Cada wallpaper pode ter suas entries no banco, consultáveis por hash ou caminho.
- **Migrations de schema de runtime**: Assim como apps Electron migram o esquema do banco, o MakaiCode runtime pode precisar evoluir sua IR (RuntimeScene, GpuMesh) entre versões do motor — uma tabela de migrations garante compatibilidade backward.
- **Persistência de preferências**: Substituir JSON files soltos por uma tabela SQLite para preferências do usuário (wallpaper favoritos, configurações de layout, histórico de wallpapers aplicados). Consultas SQL são mais eficientes e consistentes que ler/gravar arquivos manualmente.
- **Queue de compilação**: Uma tabela `compile_queue` no SQLite pode servir como fila persistente para batch compilation de shaders, sobrevivendo a crashes do processo (o estado da fila é salvo no disco).

## O que NÃO se aplica ao nosso runtime

- **Conexões remotas/distribuídas**: SQLite não suporta conexões de rede — é embutido no processo. Não faz sentido para arquitetura client-server ou microsserviços do MakaiCode Forge.
- **Alto throughput de escrita concorrente**: SQLite bloqueia o arquivo inteiro em escrita. Para workloads com centenas de escritas/sec (como streaming de frames de vídeo), SQLite é o gargalo — usar para metadados estáticos, não para dados de renderização em tempo real.
- **Replicação/clustering**: SQLite não tem replicação master-slave ou clustering. Se o MakaiCode precisasse de sincronização entre múltiplas máquinas, PostgreSQL seria a escolha.
- **Query planner complexo**: O otimizador de queries do SQLite é menos sofisticado que o do PostgreSQL para joins complexos com tabelas muito grandes (>100k rows). Para nosso uso (metadados de wallpapers, configurações), o volume é pequeno e não é um problema.
- **Extensões server-side**: Não podemos usar extensões como `pg_trgm` ou `jsonb` do PostgreSQL. As funções JSON do SQLite (`json_extract`, `json_object`) são suficientes para nosso uso.

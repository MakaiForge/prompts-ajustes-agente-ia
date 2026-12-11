## Objetivo

Documentar padrões de erro comuns do SQLite (locked database, corrupted database, table not found) para diagnóstico rápido e resolução consistente, aplicável ao Electron do MakaiCode que usa `electron-store` (SQLite-backed).

## Conceitos-chave

- **Locked Database**: Outro processo tem uma transação aberta — diagnosticar com `lsof /path/to/db` ou verificar processos concorrentes, fix usar WAL mode e retentar com backoff exponencial.
- **Corrupted Database**: Crash durante write — diagnosticar com `PRAGMA integrity_check`, fix restaurar de backup e habilitar WAL mode com `PRAGMA journal_mode=WAL`.
- **Table Not Found**: Migrações não aplicadas — diagnosticar com `.tables` para verificar schema, fix rodar migrações na ordem correta.

## Como funciona

Cada erro segue o modelo de etapas: Causa → Diagnóstico → Fix. O diagnóstico usa comandos SQLite diretos (`lsof`, `PRAGMA integrity_check`, `.tables`) que não dependem de ferramentas externas. O fix prioriza recuperação automática (WAL mode, retry com backoff) antes de intervenção manual (restauração de backup). A prevenção é implicitamente tratada pela adoção obrigatória de WAL mode e backup regular.

## Ideias reutilizáveis para MakaiCode

Aplicar a abordagem `PRAGMA integrity_check` para validação do cache de textures e pipelines do MakaiCode (verificação automática na inicialização). Usar WAL mode em qualquer banco SQLite do sistema Electron do MakaiCode (electron-store, preferências do usuário, cache de presets). Aplicar retry com backoff exponencial para operações de I/O no renderer que dependem do main process via IPC.

## O que NÃO se aplica

Banco de dados relacionais completos (PostgreSQL, MySQL, CockroachDB), migrações de schema complexas com múltiplas tabelas e relacionamentos, erros de ORM (Prisma, Drizzle, SQLAlchemy), problemas de replicação ou clustering, e operações em lote (bulk inserts/updates) que não são erros mas sim otimizações.
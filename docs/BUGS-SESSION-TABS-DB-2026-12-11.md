# BUGS — Abas de sessão não reabrem após restart (DB por canal) — 2026-12-11

## Sintoma
Depois de um restart, todas as abas/chats que estavam abertos "morreram". A lista de abas
persistida continuava correta (`~/.local/state/makai/ui-audit-fixes/tui/tabs.json`), mas as
sessões não abriam: os IDs existiam em outro banco de dados.

## Causa raiz
O caminho do SQLite variava por canal/versão do build em `packages/cli/src/database-path.ts`:

```ts
OPENCODE_CHANNEL in ["latest","dev","beta","next","prod"] ? "makai.db" : `makai-<channel>.db`
```

O canal do build atual é `ui-audit-fixes`, logo o banco passa a ser
`~/.local/share/makai/makai-ui-audit-fixes.db`. O serviço antigo (persistente, porta 49377,
registro `~/.local/state/makai/service.json`) rodava com canal "latest/dev" e usava
`makai.db` — onde estavam as sessões das abas abertas.

No restart o binário novo não encontrou o registro do seu canal
(`service-ui-audit-fixes.json`), subiu um segundo serviço (porta 35119) apontando para
`makai-ui-audit-fixes.db` (banco diferente) e as abas salvas referenciaram sessões que não
existiam nesse banco. Resultado: abas não abrem / sessão "não encontrada".

Evidência:
```
pid 1042336 (porta 49377, 1d) -> fd aponta /home/cas/.local/share/makai/makai.db
pid 1681906 (porta 35119, novo)-> fd aponta /home/cas/.local/share/makai/makai-ui-audit-fixes.db
tabs.json -> ses_d9ab4ac46ffe40DB5iEdhxBQsb, ses_d9aa2570fffep0EwKgSi0YZYNZ, ses_d9aa0a12bffehBqcM1cOqTbV5L
essas 3 sessões existiam só em makai.db (não em makai-ui-audit-fixes.db)
```

## Correção
1. **Fonte** — `packages/cli/src/database-path.ts` agora usa um único banco estável por
   instalação (`makai.db`), independente de canal. `OPENCODE_DB` continua tendo prioridade
   para bancos isolados/testes. Motivo: app single-user; trocar de build/canal não pode
   "esconder" sessões abertas em outro arquivo.
2. **Ambiente atual (binário já compilado)** — adicionado
   `OPENCODE_DISABLE_CHANNEL_DB=1` ao `env` de
   `~/.config/makai/service-ui-audit-fixes.json`; `databasePath` já respeita essa variável,
   então o próximo start desse serviço usa `makai.db`.
3. **Migração de dados** — os dois bancos existentes foram fundidos (união por `INSERT OR IGNORE`
   em `project, session_v2, session_message, session_part, session_inbox, blob, blob_ref`;
   schemas idênticos). Backup em
   `~/.local/share/makai/backups/20261211-premerge/`.

## Verificação
- Backup: `makai.db.bak` (29 MB) e `makai-ui-audit-fixes.db.bak` (62 MB).
- Pós-fusão: ambos os bancos com 33 sessões / 4644 mensagens / 8640 partes.
- Servidores 49377 e 35119 listam as 3 sessões das abas; `session list` = 29 raízes em cada.
- As 3 abas (`ses_d9ab…`, `ses_d9aa2570…`, `ses_d9aa0a12…`) abrem.

## Arquivos
- `packages/cli/src/database-path.ts` (editado)
- `~/.config/makai/service-ui-audit-fixes.json` (env adicionado)
- `~/.local/share/makai/{makai.db,makai-ui-audit-fixes.db}` (fundidos, com backup)

## Pendência
- Rebuild do binário para incorporar a correção definitiva do `database-path.ts`.
- Auto-migração opcional no boot: se existir `makai-<channel>.db` irmão, fundir no `makai.db`
  antes de abrir o servidor (evita perda em máquinas de terceiros).

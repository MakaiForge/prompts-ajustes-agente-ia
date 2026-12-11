# Backups do 2API — índice e política

Snapshot do serviço OpenCode2API **em uso nesta máquina** antes de qualquer alteração
de integração no fork. Objetivo: permitir voltar exatamente ao estado atual se a
integração nativa não for bem-sucedida.

> **Contém segredos.** Os `.zip` guardam `server_keys`, `zen_keys`/`go_keys`,
> `connection.json` (senha da WebUI quando conhecida), `password_hash`, caches e logs.
> Ficam fora do Git (ver `.gitignore` desta pasta) e com permissão `0600`.

## Backups

| ID | Data | Origem | Versão | Binário sha256 | Tamanho | Arquivo |
|---|---|---|---|---|---|---|
| `2api-backup-20261211-034657` | 2026-12-11 03:46 | `~/.local/share/makai/opencode2api` + `~/.local/share/makai/bin/opencode2api` | healthz `2e938ef` (v1.5.2) | `995c5714e8d6ab7ec0ddc50c5037b93109b2e681bb726ed6f954ecb1703031f6` | 5.7 MB | `2api-backup-20261211-034657.zip` (sha256 `e4f128eedd0671408cd692e833bf4e84867994d0c58a47cf848fb39c7f8020db`) |

Contexto do snapshot:

- API: `127.0.0.1:9090` · WebUI/admin: `127.0.0.1:9091`
- `/healthz`: `status=ok`, `ready=true`, 81 modelos (50 expostos), 1 Zen key, WARP `dual` pool 5.
- Fork no commit `d4eff4fd4e944677ebc93e33d8c658f36df84ac4` (branch `ui-audit-fixes`).
- Supervisor Node + filho `opencode2api -config .../config.json` (PIDs no `meta/`).

## Conteúdo do zip

```
<id>/RESTORE.txt            instruções de restauração (também em RESTORE.md)
<id>/service/               cópia integral de ~/.local/share/makai/opencode2api/
    config.json             configuração ativa (segredos)
    config.json.bak/.backup versões anteriores
    config.json.*.json      caches de catálogo, dev, availability, rotation
    connection.json         login da WebUI salvo pelo Makai
    provider-snippet.json   provider Makai que aponta para o gateway
    status.json, *.pid      estado e PIDs
    opencode2api.*.log      logs de saída/erro/supervisor
<id>/bin/opencode2api       binário em uso (sha256 em meta/versions.txt)
<id>/meta/                  healthz, processos, portas, versões, sha256sums
```

## Verificação

```bash
# integridade do zip
unzip -t docs/opencode2api/backups/2api-backup-20261211-034657.zip

# hashes de todos os arquivos internos
unzip -p docs/opencode2api/backups/2api-backup-20261211-034657.zip '*/meta/sha256sums.txt'
```

## Restaurar

Passo a passo em [`RESTORE.md`](RESTORE.md). Resumo: parar o serviço, mover o diretório
atual para `opencode2api.pre-restore`, extrair `service/` sobre
`~/.local/share/makai/opencode2api`, restaurar o binário, subir e checar `/healthz`.

## Novo backup

O procedimento usado está descrito em [`RESTORE.md`](RESTORE.md#gerar-novo-backup).
Sempre: copiar o diretório de serviço, o binário e os metadados; zipar com `chmod 600`;
atualizar esta tabela.

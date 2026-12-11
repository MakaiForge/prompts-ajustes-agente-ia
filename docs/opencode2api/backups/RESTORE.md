# Restaurar o 2API ao estado do backup

Este documento descreve como voltar o serviço OpenCode2API exatamente ao estado
capturado, sem depender de nada além do zip e do binário `makai`.

## Pré-requisitos

- Zip do backup (ex.: `2api-backup-20261211-034657.zip`).
- Acesso a `~/.local/share/makai/` (ou ao `MAKAICODE_DATA_DIR` usado).
- O serviço pode estar rodando; o restore **para** o serviço.

## 1. Parar o serviço

```bash
~/Desktop/makai opencode2api stop
```

Se o comando não estiver disponível, encerre pelo PID do supervisor:

```bash
kill "$(cat ~/.local/share/makai/opencode2api/opencode2api.supervisor.pid)" 2>/dev/null
sleep 1
pgrep -af opencode2api || true
```

Não use `kill -9` no supervisor antes de tentar `SIGTERM`; o supervisor encerra o filho
de forma graciosa.

## 2. Preservar o estado atual (rollback do rollback)

```bash
TS=$(date +%Y%m%d-%H%M%S)
mv ~/.local/share/makai/opencode2api ~/.local/share/makai/opencode2api.pre-restore-$TS
```

Se o diretório não existir, ignore.

## 3. Extrair o backup

```bash
cd /tmp
unzip -o /caminho/para/2api-backup-20261211-034657.zip
STAGE=/tmp/2api-backup-20261211-034657
```

Confira a integridade antes de copiar:

```bash
(cd "$STAGE" && sha256sum -c meta/sha256sums.txt)
```

## 4. Restaurar dados e binário

```bash
cp -a "$STAGE/service" ~/.local/share/makai/opencode2api
chmod 700 ~/.local/share/makai/opencode2api
chmod 600 ~/.local/share/makai/opencode2api/config.json \
          ~/.local/share/makai/opencode2api/connection.json

cp -a "$STAGE/bin/opencode2api" ~/.local/share/makai/bin/opencode2api
chmod 755 ~/.local/share/makai/bin/opencode2api
```

Os PIDs gravados no backup são antigos e não devem ser reutilizados; o supervisor
recria `opencode2api.pid`/`opencode2api.supervisor.pid` ao subir.

## 5. Subir e verificar

```bash
~/Desktop/makai opencode2api start
sleep 2
curl -s http://127.0.0.1:9090/healthz
```

Esperado: `status=ok` e `ready=true`. Se o healthcheck retornar 503, veja
`~/.local/share/makai/opencode2api/opencode2api.out.log` (catálogo pendente, WARP sem
exit ou proxy ausente).

## 6. Reverter a restauração (voltar ao estado imediatamente anterior)

```bash
~/Desktop/makai opencode2api stop
rm -rf ~/.local/share/makai/opencode2api
mv ~/.local/share/makai/opencode2api.pre-restore-<TS> ~/.local/share/makai/opencode2api
~/Desktop/makai opencode2api start
```

## Gerar novo backup

Procedimento reproduzível (o mesmo usado para o snapshot de 2026-12-11):

```bash
TS=$(date +%Y%m%d-%H%M%S)
SRC="$HOME/.local/share/makai/opencode2api"
BIN="$HOME/.local/share/makai/bin/opencode2api"
DEST="docs/opencode2api/backups"
STAGE="/tmp/makai/2api-backup-$TS"
mkdir -p "$STAGE/meta" "$STAGE/bin" "$DEST"
cp -a "$SRC" "$STAGE/service"
cp -a "$BIN" "$STAGE/bin/opencode2api"
curl -s http://127.0.0.1:9090/healthz > "$STAGE/meta/healthz.json"
ps -eo pid,ppid,etime,args | grep opencode2api | grep -v grep > "$STAGE/meta/processes.txt"
ss -ltnp | grep -E ':9090|:9091' > "$STAGE/meta/ports.txt"
(cd "$STAGE" && find service bin -type f -print0 | sort -z | xargs -0 sha256sum > meta/sha256sums.txt)
zip -q -r -y "$DEST/2api-backup-$TS.zip" "2api-backup-$TS"
chmod 600 "$DEST/2api-backup-$TS.zip"
```

Atualize a tabela em [`INDEX.md`](INDEX.md) com o novo ID, versão e sha256.

## Segurança

- Não copie o zip para repositório, chat, issue ou nuvem sem controle de acesso.
- Não cole `config.json`, `connection.json` ou saída de `/api/config/reveal` em relatórios.
- O backup preserva a `server_key` local e a chave upstream; trate como credencial viva.

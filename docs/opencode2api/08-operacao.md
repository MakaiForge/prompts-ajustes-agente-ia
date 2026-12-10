# 08 - Operação e diagnóstico

## Comandos
```bash
bun test                 # 165 testes offline (unit, contrato, regressão)
bun run verify           # live: sonda cada modelo grátis
bun run verify:quick     # live: para no primeiro que responde
bun run drill            # drills de self-healing (live + offline)
bun run fingerprint:check# TLS ClientHello x baseline
```
Exit do `verify.js`: `0` respondeu; `2` bridge saudável e TLS ok mas o IP foi recusado
(allowance/abuse) - é o caso de "rede limitada", não reinstalar; `1` falha real.

## Health
`curl -s http://127.0.0.1:20129/health` devolve `status`, `runtime`, `discoveredModels`,
`identity` (UA, headers, tools, endpoints, gate.lastRejection) e `egress` (mode e pool sem credenciais).

## Drills de gate (`gate-drill.js`)
Corrompe de propósito um estado e confere que UM pedido se auto-recupera e devolve 200:
`version-floor`, `empty-tools`, `session-shape`, `legacy-shape` (live); `routing`, `allowlist`,
`retry-endpoint`, `endpoint-move`, `gate-heal`, `full-corrupt` (offline). Se o IP está em cooldown,
os 4 live viram `SKIP` (não agravam) e os 6 offline decidem o exit code.

## Troubleshooting
- **403 "abusive traffic"**: bloqueio de IP terminal -> trocar de entrada no pool.
- **403 FreeTierError persistente**: cooldown por IP -> esperar a janela ou outro IP/túnel.
- **429 / BUSY**: limite -> rate limit/backoff.
- **404 modelo aposentado**: catálogo desatualizado -> refresh.
- **Túnel morto parecendo saudável**: use `./tunnel-doctor.sh` (report), `--reap` (mata sessões sem transporte SSH),
  `--check` (keepalive). Um forward só existe enquanto houver um ESTAB do SSH por trás.

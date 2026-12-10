# 09 - 2API nesta máquina (verificado em 2026-12-07)

## O que está rodando
- `opencode-free-bridge.service` ativo: `127.0.0.1:20129` (API + painel + /health).
- binário `opencode2api`: `127.0.0.1:8080` (API) e `127.0.0.1:8081` (WebUI).
- IP de saída direto da máquina: `179.190.160.13` (BR, AS28220 ALARES INTERNET S/A).

## Egress do bridge agora
`/health` -> `egress.mode: "pool"`, 11 entradas (10 habilitadas), estratégia `priority-failover`.
Pool = 10 proxies residenciais (ex.: `38.154.185.97`, `23.26.71.145`, `104.164.49.38`) expostos por
túneis locais `127.0.0.1:18900-18909`.

## Problema encontrado
- **Nenhuma porta 18900-18909 está escutando**: os túneis SSH que dão vida ao pool estão caídos.
- Por isso: `/v1/models` vazio (`discoveredModels: 0`) e chat -> `ECONNREFUSED`/`500`.
- O binário na 8080 e a WebUI na 8081 continuam de pé; `opencode2api-free.service` está `activating`.

## Leitura
O 2API está "montado", mas o pool de rotação está sem túneis ativos no momento - o limite por IP só é
contornado quando o pool tem saída viva. Para voltar a funcionar: restabelecer os túneis `189xx`
(ver `05-egress.md`) ou usar `direct`/um proxy único no painel.

# 02 - Como funciona o free tier

## A regra central
O free tier do OpenCode é limitado **por IP de saída**, não por conta. Por isso:
- Trocar de IP renova a cota -> `pool` de IPs faz um processo durar muito mais.
- A mesma conta, mesmo IP, é punida por um tempo (cooldown) ao exceder.

## Modelos grátis
A lista é derivada de `models.opencode.ai/api.json` (filtro `cost.input === 0` e
`status !== "deprecated"`) e cacheada em `~/.opencode-free-bridge/cache/catalog.json`.
Exemplos do README: `big-pickle`, `mimo-v2.6-flash-free`, `nemotron-3-ultra-free`,
`deepseek-v4.1-flash-free`, `glm-5.3-flash-free`, `space-bunny-free`.
Modelos pagos/aposentados são recusados localmente (HTTP 404) em vez de ir ao upstream falhar com 401.

## O gate do upstream
Para "só permitir OpenCode oficial", o upstream responde `403 FreeTierError` em vários casos
diferentes, com a MESMA mensagem:
- IP de saída recusado / em cooldown;
- requisição sem uma tool chamada `read`;
- User-Agent que não é `opencode/<canal>/<semver>/<nome>`;
- requisição sem header de sessão;
- TLS ClientHello diferente do CLI oficial.

O bridge resolve isso se passando pelo CLI oficial (ver `03-identidade-e-tls.md`).

## Bloqueio explícito de IP
Quando o upstream diz `detected abusive traffic from this IP address` / `Detect Abuse Traffic`,
isso é **terminal** para aquele IP: o bridge responde `X-OpenCode-Gate: ip-abuse` e não tenta
refresh/re-mint, porque nada no cliente limpa uma flag atrelada à rede. A saída é trocar de IP no pool.

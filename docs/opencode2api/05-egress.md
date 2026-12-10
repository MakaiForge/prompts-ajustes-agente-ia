# 05 - Egress: pool, proxy, relay

## Modos de saída (`egress.mode`)
| Modo | Como | Uso |
|---|---|---|
| `direct` | sai pelo IP da máquina | padrão |
| `proxy` | um proxy HTTP (`CONNECT`) | um IP só |
| `relay` | `UPSTREAM_RELAY_URL` (Cloudflare/Vercel/Deno/Netlify) | egress do relay |
| `pool` | lista de IPs rotativos com health | **item que dá "mais tempo"** |

## Pool
- **Uma entrada** = URL (`http://user:pass@host:port`), `{id,label,url,enabled,weight}`, ou `{direct:true}`.
- **Estratégias**: `round-robin` (padrão), `failover` (fixa no primeiro saudável; preserva cache de prompt),
  `random` (ponderado); nesta máquina `priority-failover`.
- **Cooldown por entrada**: recusa conta para *aquela* entrada; backoff dobra por falha
  (base 120s até 30min); `429` vale 4x; sucesso zera.
- **Sempre envia**: se tudo está em cooldown, usa o que recupera primeiro (não vira bridge morto).
- **Failover no gate**: descarta a entrada recusada e repete por outra, na mesma requisição.
- **Um egress por requisição**: retries de protocolo/endpoint/5xx/gate reusam a entrada inicial.
- **Persistência**: cooldowns em `<state>/pool-health.json` (0600), chaveados por hash da identidade do egress.

## Proxy HTTP
O painel (`http://127.0.0.1:20129/`) aceita um proxy HTTP; todo pedido tunela por ele (`CONNECT`).
Só `http://`/`https://` (Bun recusa SOCKS5: `UnsupportedProxyProtocol`). Credenciais ficam em
`proxy.json` (0600) e nunca aparecem no painel/`/health`. `UPSTREAM_PROXY_URL` sobrepõe e trava edições.

## Membro de pool a partir de outra máquina
`egress-proxy.js` é um proxy HTTP CONNECT sem dependências:
```bash
# no nó
PORT=8888 EGRESS_PROXY_TOKEN=secret bun egress-proxy.js
# no host do bridge (porta loopback para o proxy nunca ficar exposto)
ssh -L 127.0.0.1:20251:127.0.0.1:8888 node
```
`/healthz` é anônimo (só uptime/contagem de conexões). É assim que o pool funciona: túneis SSH para
proxies residenciais remotos.

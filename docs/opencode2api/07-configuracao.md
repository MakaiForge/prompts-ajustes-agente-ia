# 07 - Configuração

## Variáveis de ambiente
| Variável | Padrão | Papel |
|---|---|---|
| `PORT` | 20129 | porta |
| `HOST` | 127.0.0.1 | bind (sem auth: manter loopback) |
| `CORS_ORIGIN` | "" | origens CORS |
| `UPSTREAM_TIMEOUT_MS` | 120000 | timeout do upstream |
| `MAX_BODY_BYTES` | 10485760 | tamanho máximo do corpo |
| `IDENTITY_TTL_MS` | 900000 | validade da identidade |
| `UPDATE_MODE` | reactive | adota release só em 403/426 ou sempre |
| `GATE_RETRY_COOLDOWN_MS` | 30000 | supressão de retry após 403 |
| `GATE_REFRESH_COOLDOWN_MS` | 30000 | intervalo entre refreshes forçados |
| `DNS_RESULT_ORDER` | ipv4first | ordem DNS (o gateway recusa IPv6) |
| `TOOL_PROFILE_SCOPE` | core | core (mínimo) -> full no retry |
| `OPENCODE_CHANNEL` | latest | canal do OpenCode |
| `OPENCODE_MAJOR` | - | fixa linha major |
| `OPENCODE_USER_AGENT` | derivado | sobrepõe UA |
| `OPENCODE_CATALOG_URL` | models.opencode.ai/api.json | catálogo |
| `OPENCODE_CACHE_DIR` | ~/.opencode-free-bridge/cache | cache (off desliga) |
| `OPENCODE_CHAT_URL` / `OPENCODE_RESPONSES_URL` | derivado | endpoints |
| `UPSTREAM_RELAY_URL` | - | relay de egress |
| `UPSTREAM_PROXY_URL` | - | proxy padrão do operador |
| `UPSTREAM_PROXY_POOL` | - | override do pool (`label=url,...`) |
| `UPSTREAM_PROXY_STRATEGY` | - | round-robin/failover/random |
| `PANEL_ALLOWED_HOSTS` | - | hosts extras do painel |
| `AUTO_UPDATE` | 1 | procura atualização do bridge |
| `ALLOW_NODE` | - | permite Node só para testes offline |

## proxy.json (estado de saída, 0600)
```json
{ "strategy": "priority-failover",
  "pool": [ { "id": "...", "label": "38.154.185.97",
              "url": "http://127.0.0.1:18903", "enabled": true,
              "exitIp": "38.154.185.97",
              "proxy_url": "http://<creds>@38.154.185.97:6370" } ] }
```
Cada `url` é o túnel local; `proxy_url` é o proxy real (para onde o túnel aponta). Credenciais nunca
são devolvidas por `/health`.

## warp (nota prática)
- `warp.enabled`, `warp.pool_size` (exits simultâneos, 0-32), `warp.stack` (`dual`|`ipv4`|`ipv6`),
  `warp.proxy_fallback`. Ajustável só em `config.json` + restart nesta build (sem endpoint de escrita).
- `dual` usa v4 e v6; mais exits = mais cota (limite é por IP). Ver doc 12 seções 6-8 (medições de carga).

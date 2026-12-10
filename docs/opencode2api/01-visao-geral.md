# 01 - Visão geral e componentes

## O que é
`opencode-free-bridge` v2.4.0 (JavaScript, Bun, zero dependências npm). Um servidor HTTP local que
fala o `/v1` da OpenAI (e `/v1/messages` da Anthropic) e por baixo age como cliente do OpenCode.

## Dois jeitos de "usar o 2API" nesta máquina
Há dois artefatos distintos que fazem o papel de 2API:

1. **Binário `opencode2api`** (`~/.local/share/makai/bin/opencode2api`, 13.9 MB) - o produto empacotado.
   Config `~/.local/share/makai/opencode2api/config.json`:
   ```json
   {
     "listen": "127.0.0.1:8080",
     "server_keys": [ "<1 chave>" ],
     "webui": { "enabled": true, "listen": "127.0.0.1:8081", "session_ttl_minutes": 720 },
     "anonymous": true,
     "upstream": {
       "zen": "https://opencode.ai/zen",
       "go": "https://opencode.ai/zen/go",
       "anonymous": "https://opencode.ai/inference"
     }
   }
   ```
2. **O bridge-fonte** `~/.opencode-free-bridge` (o código que este documento descreve em detalhe).

## Portas
| Porta | Quem | Papel |
|---|---|---|
| 8080 | binário opencode2api | API OpenAI-compatible (`/v1`) |
| 8081 | binário opencode2api | WebUI (painel, admin) |
| 20129 | bridge | API do bridge (`/v1`, `/v1/messages`) + painel + `/health` |
| 20130 | bridge/aux | upstream de modelos/inferência usado por outras unidades |
| 18900-18909 | proxies locais do pool | porta local de cada IP de saída (túnel) |
| 1080 / 20260 | WARP | SOCKS5 do WARP / proxy HTTP CONNECT (quando ativos) |

## Serviços systemd de usuário (nesta máquina)
- `opencode-free-bridge.service` - o bridge (ativo; dono da 20129).
- `opencode2api-free.service`, `opencode2api-nystic.service`, `opencode2api-super-mortal.service` - instâncias/variantes.
- `warp-http-proxy.service` - expõe o SOCKS5 do WARP como proxy HTTP (inativo agora).

## Estrutura do código (bridge)
```
server.js              entrada HTTP; rotas, health, painel
identity.js            identidade de wire derivada do OpenCode (UA, headers, tools, sessão)
bridge-egress.js       escolha/seleção da saída (pool/proxy/relay/direct)
egress-proxy.js        proxy HTTP CONNECT sem dependências (para virar membro de pool)
bridge-session.js      cache/handle de sessão upstream
bridge-gate.js         detecção/tratamento do gate (403 FreeTier, 426, abuse)
bridge-discovery.js    descoberta de modelos/catálogo
bridge-tools.js        perfil de ferramentas (core -> full)
transport-fingerprint.js  verifica o ClientHello TLS contra o baseline
token-budget.js        piso de tokens para modelos de reasoning
proxy.js               regras de proxy/egress
anthropic.js           tradução Anthropic <-> OpenAI
chat-telemetry.js      observabilidade por chat
```

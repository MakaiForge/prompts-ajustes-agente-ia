# 11 - jasonxu114514/opencode2api (Go, upstream público)

https://github.com/jasonxu114514/opencode2api - o 2API em **Go** (GPL-3.0). Código clonado em
`projetos/jasonxu-opencode2api` (~28.7k linhas de Go, go 1.24).

## Saúde do repositório (verificado em 2026-12-07)
| item | valor |
|---|---|
| estrelas / forks | 1553 / 291 |
| criado | 2026-08-13 |
| último push | 2026-12-04 |
| última release | v1.5.2 (2026-11-30) |
| issues abertas | 24 |
| arquivado | não |
| licença | GPL-3.0 |

Está **ativo**: commits quase toda semana e várias releases por mês. Dá para manter por bastante tempo.

## Backups / espelhos
- **Forks (backup distribuído)**: 291 forks; exemplos com push recente: `AKS-LOGIC/opencode2api`,
  `dunecache/opencode2api`, `danxinqiao/openApi`, `Thanhh2615/opencode2api`, `GuoSIC77/opencode2api`, `zhuweiyou/opencode2api`.
  Um fork é cópia integral do histórico, então serve de backup.
- **Projetos derivados/reimplementações** (não são o mesmo código): `TiaraBasori/OpenCode2API` (★434),
  `6Kmfi6HP/opencode2api` (★163), `spfnas/opencode2api-free` (★36), `Userluckytian/opencode2api_enhance` (★30),
  `super-mortal/opencode2api` (★23), `Nystic-Shadow/Opencode2api` (★12).
  Atenção: algumas pastas do fork local citam esses nomes (`Nystic`, `super-mortal`), então o fork pode ser
  derivado deles - não do jasonxu. A verificar no código se importa.
- **Espelho fora do GitHub**: não encontrei. Gitee deu timeout, GitCode 404, Codeberg 403. Se quiser um
  espelho garantido, dá para criar (Gitee/GitCode/Codeberg/self-host) - é só um `git push --mirror`.

## O que ele faz (tem tudo do 2API e mais)
O `internal/` tem: `gateway`, `identity`, `models`, `oauth`, `protocol`, `rotation`, `warp`, `admin`, `telemetry`.
- **API compatível**: OpenAI (`/v1/models`, chat) + Anthropic + "System One" + Responses.
- **Pool de chaves e de proxy**: `zen_keys`/`go_keys`, `proxies` (`direct`, `direct4`, `direct6`,
  HTTP/HTTPS/SOCKS5/SOCKS5H), `proxyfile`, `proxy_bindings` (prende chave a proxy/rota).
- **Rotação de modelos**: grupos `sota` e `sweet` (DeepSeek, GLM, Grok, Kimi, Qwen), avança no erro.
- **WARP embutido**: `warp.enabled` - túnel Cloudflare WARP em processo (UDP 2408), sem TUN nem mexer em
  rota/interface. `warp.stack` = ipv6 (padrão) / ipv4 / dual, `pool_size` 1-32, `proxy_fallback`.
  Esta é a peça que o fork local não tem funcionando (pool de túneis morta): aqui a rotação é do próprio WARP.
- **Utls**: usa `refraction-networking/utls` - imita o handshake TLS de um cliente (mesma ideia do
  fingerprint do bridge).
- **Identity**: `internal/identity` (mesma ideia do self-healing do bridge).
- **WebUI embutida**: não precisa de Node nem de banco.

## Comparação com o 2API (o fork)
| Aspecto | fork local (bridge JS) | jasonxu (Go) |
|---|---|---|
| Protocolos | OpenAI + Anthropic + Responses | OpenAI + Anthropic + Responses + System One |
| Rotação | pool de proxies (túneis 189xx) | pool de proxies **e WARP em processo** |
| TLS fingerprint | Bun + baseline própria | utls (impersona cliente) |
| Distribuição | binário próprio + bridge | binário Go + Docker/compose + WebUI |
| Licença | - | GPL-3.0 |

## Veredito
É o projeto que mais se aproxima (na prática, 90-100%) do 2API, e em alguns pontos vai além
(WARP embutido, utls). É o único dos analisados que realmente troca a saída (WARP) em vez de só fingir
header. Fica no `docs/opencode2api` para estudo; nada foi implementado no fork.

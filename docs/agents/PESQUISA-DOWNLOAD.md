# Pesquisa e download (capacidades reais)

## Inventario: o que ja existe no Makai
| Capacidade | Tool | O que faz |
|---|---|---|
| Buscar na web | `websearch` | query -> lista de urls/titulos |
| Abrir pagina | `webfetch` | url -> texto/markdown/html |
| Requisicao crua | `http` | GET/HEAD/POST... -> status, headers, body |
| Baixar arquivo/foto | `download` | url -> arquivo no disco (UA de navegador, limite, sem sobrescrever, detecta desafio) |
| Extrair de HTML | `html` | extractLinks / extractText |
| Rede | `dns`, `ip` | DNS e IP |
| Arquivos | `archive` | zip/tar/gzip local |
| Navegador real | `browser` (desktop) | abrir aba, snapshot, find, evaluate (JS), click, fill, wait, screenshot, network.list/get, upload |
| MCPs | `browser`, `scrape`, `makai-forger-download` | opcionais no catalogo |

## Fluxo completo (pesquisar -> achar -> baixar -> verificar)
1. Achar: `websearch query=...` (ou o usuario da a url).
2. Abrir/listar: `webfetch` ou `http` + `html extractLinks`.
3. Baixar:
   - Link direto: `download url=... dir=...`.
   - Link protegido (Cloudflare/bot): abrir com `browser` (`tabs.open` -> `snapshot`/`find` -> `click` -> `wait` -> `network.list` para a URL real) e entao `download` dessa URL.
4. Verificar: `download` retorna bytes, content-type e caminho; conferir o tipo (ex.: `image-info`, `archive list`).

## Fallback (quando o download falha)
`download` devolve `ok:false` + `error` explicando o motivo:
- **403 / 401**: site exige UA/cookie. Tenta UA de navegador (padrao); se persistir, abre no `browser`.
- **desafio anti-bot** ("blocked by an anti-bot challenge"): NAO salva a pagina de captcha como arquivo. Explica ao usuario e tenta pelo `browser` real; se ainda falhar, entrega o link para o usuario abrir no navegador dele.
- **timeout**: site lento/instavel. Tenta de novo com `timeoutMs` maior ou outro mirror.
- **maxBytes**: arquivo maior que o limite; pedir confirmacao e aumentar.

Regra: nunca fingir que baixou. Se falhou, dizer o porque e o que tentar (browser, mirror, link direto).

## Testes feitos (2026-12-08)
- Unitarios (`download.test.ts`, 5 pass): url invalida, arquivo local, nao sobrescreve, maxBytes, desafio anti-bot.
- Internet real: foto Wikimedia (JPEG) OK; zip do GitHub OK; PDF do w3.org 403 (UA/site) -> cai no fallback; nowsecure.nl serviu conteudo normal (nao era desafio).
- Suite completa: 162 pass / 0 fail (39 arquivos). Preflight: 66 tools, manifesto v7, OK.

## Limites
- Sem solver de captcha: o desafio e resolvido abrindo um navegador real (`browser`), como um usuario.
- Conteudo adulto / de terceiro restrito nao e baixado; o mecanismo e geral e testado com alvos legitimos.
- Downloads grandes sao possiveis (maxBytes padrao 100 MB, ajustavel).

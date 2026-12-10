# Freebuff ↔ Makai Coder / opencode2api — estudo e plano de integração

> Status: **estudo (fase 1)**. Nada implementado ainda. Ver a regra de revisão no fim.
> Data: 2026-12-07.

## 1. Contexto

O `opencode2api` (nesta máquina na porta 8080) já funciona há semanas como provider do
OpenCode/Makai. A pergunta é se dá para somar o Freebuff como **outra fonte de modelos**,
rodando junto, sem conflito, e quanto esforço/manutenção isso custa.

## 2. O que é o Freebuff

Freebuff (`https://freebuff.com`, do `CodebuffAI`) é um agente de código gratuito com
backend em `codebuff.com`. O CLI oficial é o pacote npm `freebuff` (atual `0.2.38`,
bin `freebuff`, dependência `tar`). O login do CLI grava um `credentials.json` com um
`authToken` por conta.

O que os proxies fazem: expõem o backend do Freebuff como API compatível com OpenAI
(`/v1/chat/completions`, `/v1/models`) e, em alguns, Anthropic (`/v1/messages`).

## 3. Ecossistema (não é um repositório só)

Levantado no GitHub em 2026-12-07. A ideia do usuário é "rever sempre", então isto vira
uma tabela viva.

### 3.1 Referência principal
| Repo | Linguagem | ★ | Observação |
|---|---|---|---|
| `Quorinex/Freebuff2API` | Go | 768 | **Upstream de referência.** O `free-buff-lol` é tradução dele. Docker em GHCR. |
| `notBlubbll/free-buff-lol` | JS/Bun | 51 | Tradução Node/Bun do Go, `proxy.js` (~2309 linhas), dashboard OAuth. |

### 3.2 Alternativas ativas que valem acompanhar
| Repo | Linguagem | ★ | Por quê |
|---|---|---|---|
| `pingmike2/freebuff2api-wokers` | JS | 401 | Worker Docker-first, muito ativo. |
| `XxxXTeam/freebuff2api` | Python | 206 | Alternativa em Python, ativa. |
| `HengXin666/freebuff-proxy` | TS | 101 | Proxy Docker "one-click". |
| `jxjhheric/freebuff2api-wokers` | JS | 12 | Worker Cloudflare. |
| `chenjh16/freebuff2api` | TS | 7 | TypeScript. |
| `yuzu-octopus/freebuff2api` | TS | 4 | Router local OpenAI-compatible. |
| `OddlyLabs/FreeBuff2API` | JS | 4 | Gateway local OpenAI+Anthropic, one-click Windows. |
| `kelvindesman/freebuff-autocontinue` | TS | 4 | Contorna o corte de sessão de 1h. |
| `SimonStnn/freebuff-opencode-plugin` | TS | 0 | **Plugin direto para o OpenCode** — vale ver antes de proxy. |

### 3.3 Forks do `free-buff-lol`
13 forks, nenhum com estrela/atividade relevante (`MisterWanted`, `itsmekgg`, `Kaedo17`,
`MBHudson`, `play-station451`, `NOTAM-bobk`, `prajazz66`, `Jemesnb`, `mahanshafaei`,
`twilightt1`, `marktantongco`, `SoulWayy`, `ooo-mmm`). Não são fonte de verdade;
o upstream é o `Quorinex/Freebuff2API` (Go).

## 4. Como funciona (free-buff-lol, lido do `proxy.js`)

- Config: `.config/config.json` no diretório do projeto, sobrescrito por env:
  `LISTEN_ADDR`, `UPSTREAM_BASE_URL`, `AUTH_TOKENS`, `API_KEYS`, `ENABLED_MODELS`,
  `REQUEST_TIMEOUT`.
- `LISTEN_ADDR` padrão `:8080` → **colide** com o `opencode2api`.
- Credencial: lê `credentials.json` do `manicode` (Linux `~/.config/manicode/`,
  Windows `AppData/Roaming|Local/manicode/`), pega `authToken` de cada conta.
- Sessão reaproveitada por token+modelo (`ensureSession`, `/api/v1/agent-runs` START/FINISH).
- **Debounce global de 1,3 s** entre requisições (`debounceRequest`) → ruim p/ agentes
  paralelos/subagentes; ok para chat longo de um usuário.
- Rotação de token, refresh periódico de modelos, tratamento de 429.
- **Não usa WARP/SOCKS** no `proxy.js`; `socks-proxy-agent`/`https-proxy-agent` estão no
  `package.json` mas não são usados. O Go tem `HTTP_PROXY` opcional.

## 5. Estado desta máquina (2026-12-07)

- `freebuff` CLI: **não instalado**; `~/.config/manicode/credentials.json`: **não existe**.
- Portas em uso: 8080 (`opencode2api`), 8081 (`local-ai`). Livre sugerida: **8089**.
- `bun 1.4.5`, `node v26.13.1` disponíveis.

## 6. Conectar a conta (passos)

1. `bun add -g freebuff` (ou `npm i -g freebuff`).
2. Rodar `freebuff` uma vez e fazer login pelo fluxo do CLI.
3. Conferir `~/.config/manicode/credentials.json` (contém `authToken` por conta).
   Alternativa sem instalar: pegar o token no site citado pelo README do Go (`freebuff.llm.pm`).
4. Se o proxy exigir, definir `API_KEYS` (senha do *cliente*; vazio = acesso aberto).
   Não é senha para inicializar o proxy.

## 7. Rodar junto com o opencode2api (sem conflito)

- Porta própria: `LISTEN_ADDR=:8089` (nunca 8080/8081).
- Diretório de trabalho próprio (ele grava `.config/config.json`).
- No config do Makai/OpenCode: um segundo provider OpenAI-compatible apontando para
  `http://127.0.0.1:8089/v1`, com a chave de `API_KEYS`. O `opencode2api` continua na 8080.
- Isolar também `HOME`/XDG se quisermos não misturar credenciais.

## 8. Viabilidade e trade-offs

- **Funciona junto**: sim, são processos independentes em portas distintas; o OpenCode
  enxerga cada um como provider.
- **A favor**: MIT, isolado, é só mais um endpoint OpenAI-compatible.
- **Contra**: cliente não-oficial (pode quebrar a cada mudança do Freebuff); debounce de
  1,3 s limita paralelismo; o limite de uso segue o da conta, não é "infinito"; o ecossistema
  fragmenta rápido (dezenas de forks), então manutenção é contínua.
- **Conclusão preliminar**: vale como provider **opcional de teste** ao lado do 2API,
  não como substituto. Antes do proxy, avaliar o `SimonStnn/freebuff-opencode-plugin`.

## 9. Regras de manutenção (embutir no código/config)

- Este é um alvo em movimento: **revisar** mensalmente (ou antes de cada release) o
  `Quorinex/Freebuff2API` (Go, upstream), `notBlubbll/free-buff-lol` e o pacote npm `freebuff`.
- Se o upstream Go quebrar por mudança do Freebuff, migrar para o repo mais ativo
  (`pingmike2/freebuff2api-wokers`, `XxxXTeam/freebuff2api`) em vez de brigar com um fork morto.
- Nenhum caminho absoluto: tudo por `{env:...}`/XDG (ver `docs/LINKS-SIMBOLICOS.md`).
- Porta sempre por env (`LISTEN_ADDR`), nunca fixa.

## 10. Próximos passos

1. [ ] Instalar o CLI e logar a conta (ver §6).
2. [ ] Rodar o `free-buff-lol` na 8089 e validar `initialize`/chat.
3. [ ] Avaliar `SimonStnn/freebuff-opencode-plugin` como alternativa ao proxy.
4. [ ] Só então: config de provider no Makai + script de start isolado + testes.

# 12 - Aba 2API no app, WARP sob carga e multi-agente (2026-12-09)

Trabalho no fork (`/mnt/2a44842e-.../Makai_coder`): aba nativa de acesso ao gateway no Settings,
estudo do WARP/pool, teste de carga real e o que a documentação do 2API diz sobre "mais IAs".

## 1. Aba nativa "Acesso ao gateway" (Settings)
- Rota nova `gateway` em `packages/app/src/settings/route.ts` (+ `rootTabs`).
- Página `packages/app/src/settings/gateway/access.tsx`: status via `http://127.0.0.1:8080/healthz`,
  endpoints (API `:8080/v1`, WebUI `:8081`), abrir WebUI (`platform.openExternal`), trocar a senha
  da WebUI (`platform.setOpenCode2ApiPassword` -> IPC `AppSetOpenCode2ApiPassword`), login salvo
  (`platform.opencode2ApiCredentials` -> `connection.json`).
- Menu em `settings/shell.tsx`, ícone/rótulo em `settings/pages.ts`, i18n em `runtime/i18n/{en,br}.ts`.
- IPC já existente: `packages/desktop/src/main/ipc-handlers/app.ts` (lê `connection.json`, roda
  `opencode2api password --set`, checa `gatewayRunning` na porta 8080).
- Verificação: typecheck 0 erros (2.601 arquivos); testes do app 2919 + 389, 0 falhas.
- Erro no caminho: `read` devolve no máximo 2000 linhas/50 KB; gravar o conteúdo truncado de volta
  corrompeu `en.ts`/`br.ts`. Correção: restaurar do git e injetar com `edit` (âncora exata).

## 2. O binário em uso NÃO é a árvore `/home/cas/opencode2api-enhance`
- Rodando: `~/.local/share/makai/bin/opencode2api` (sha 148eaa44...), versão **v1.5.2**, API em
  `127.0.0.1:8080`, WebUI/admin em `127.0.0.1:8081` (`/api/*` com login de sessão, `/api/auth/login`).
- A árvore `/home/cas/opencode2api-enhance` é **v2.0.10** (commit 028af03), binário diferente
  (sha 462f5e98...) e usa `/api/admin/*`. Confundir as duas leva a testar endpoints que não existem.

## 3. WARP: pool, rotação e "mais IAs"
- `warp.pool_size` = saídas WARP simultâneas (aqui 3 após restart; máx. documentado 32). Cada request
  em andamento pega um exit e sobra 1 de reserva.
- Rotação automática: em 429/403 o exit é aposentado, re-registrado em segundo plano e trocado; há
  fallback para proxy/direto (`warp_429_exhausted`, `warp_proxy_fallback` no log).
- Não há (nesta build) pin de exit por sessão/chat: o pool é compartilhado por todas as requisições.
- Escrever config (WARP/pool) não é possível por API nesta build: POST `/api/config` -> 404
  "management endpoint not found". Ajuste é por `config.json` (`~/.local/share/makai/opencode2api/`)
  + restart. Leitura autenticada: GET `/api/config` em `:8081` após login (`/api/auth/login`, JSON
  `{username,password}`; a senha atual está em `connection.json`).

## 4. Teste de carga real (5 chats paralelos)
- 5 requisições simultâneas a `/v1/chat/completions` (modelo `subq-savant-1.4-free`): **todas HTTP 200**,
  ~25 s cada, ~26,6 s no total.
- No log durante o burst: exits usados `104.28.196.98/99/100`, `104.28.228.98/99/100` + um IPv6;
  42 legs `anon:429`; 37 eventos de exit esgotado/re-registrado; vários "egress ... ready at".
- Leitura: a rotação sob carga funciona - o 429 de um exit não derruba a requisição, ela troca de IP e
  continua. Mais paralelismo -> aumentar `pool_size` (mais exits) reduz a espera por re-registro.

## 5. Multi-chat / multi-agente
- O app já suporta subagentes e fan-out (Code Mode `agent()`; até 16 agentes simultâneos). Cada
  agente é uma requisição ao gateway e compartilha o pool WARP. Um "tools" de UI para abrir N agentes
  é viável; o teto prático é o pool/limite do gateway, não o app.

## 6. IPv4 + IPv6 (`stack: dual`) - o que realmente acontece (verificado no log)
- `stack` é a família usada no túnel WARP: `dual` aceita v4 e v6, `ipv4`/`ipv6` forçam uma.
- Contagem de legs no log (`@warp:<ip>`): vários IPv4 (`104.28.196.x`, `104.28.228.x`) e vários IPv6
  (`2a09:bac5:d9a:305a::`, `2a09:bac1:1160:3540::`, ...). Ou seja, em `dual` o pool **usa as duas
  famílias** - cada exit resolve um par v4/v6 e a conexão escolhe uma.
- Isso **não vira cota dobrada**: o limite é por IP de saída; o que renova cota é ter *mais exits*
  (`pool_size`), não a família. v4 e v6 só dão mais caminhos por exit (útil se uma família for bloqueada).
- Não há pin de chat -> IP: a rotação é no exit compartilhado, não "naquele chat".

## 7. Quantos chats simultâneos aguentam (medido)
- 8 chats paralelos -> 8/8 HTTP 200 em 2,8 s.
- 16 chats paralelos -> 16/16 HTTP 200 em 16,7 s (alguns legs levaram 6-16 s: espera por exit/registro).
- Durante os bursts: 429s e re-registros no log, mas nenhuma requisição falhou (retry + rotação).
- Tetos que importam: `pool_size` (exits simultâneos) e `retry.max_attempts` (3). Mais chats que
  exits -> enfileira/espera por um exit, não falha; `timeout_seconds` é 300.
- Regra prática: até ~pool_size de chats simultâneos, latência baixa; acima disso tudo completa, porém
  mais devagar. Com pool 3, 3-8 confortável; para 16-27 estáveis, aumentar `pool_size` (até 32).

## 8. Limite por IP é a regra
- `02-free-tier`: o free tier é limitado **por IP de saída**, não por conta. IP recusado entra em
  cooldown; `429` pesa 4x no cooldown do egress (doc 05). "Abuso detectado" é terminal para o IP.
- O WARP é um túnel real da Cloudflare (IPs verdadeiros atribuídos a cada registro), não IP "falso".

## 9. Varredura do log do gateway (2026-12-09) - "getArray"?
- **Não existe nenhum `getArray`** no log (`opencode2api.out.log`/`.err.log`), nem variantes
  (`get_array`, "array index", "out of range"). O erro citado não está registrado.
- O que o log mostra de recorrente (contagens):
  - 809 WARN `Discarding duplicate WARP exit …: WARP egress is already active or cooling down: <ip>`
  - 157 WARN `Rotating OpenCode WARP egress … (HTTP 429)`
  - 129 WARN `all active WARP exits exhausted or cooling down; stopping retries`
  - 120 WARN `WARP anonymous egress exhausted; trying explicitly enabled proxy fallback`
  - 43 ERROR `Cannot replace OpenCode WARP egress …: already active or cooling down`
- Leitura: o WARP devolve com frequência o **mesmo IP** (`104.28.196.100/32` domina), então exits
  novos são descartados como duplicados e o pool efetivo não cresce. Sob uso, esgota -> 429 ->
  fallback no proxy. Não é crash: requisições continuam (retry + rotação).
- Mitigação possível: aumentar `warp.pool_size` (até 32) e/ou esperar o cooldown; o descarte de
  duplicados é comportamento do gateway (v1.5.2), não do app - não dá para "corrigir" no código do app.

## 10. IA local configurada: Qwen3.5-9B Uncensored (Ollama) - 2026-12-09
- GGUF: `/mnt/2a44842e-.../Qwen3.5-9B-Uncensored/Qwen3.5-9B-Uncensored-HauhauCS-Aggressive-Q4_K_M.gguf`
  (Q4_K_M, 5,6 GB). Nenhum `llama-server`/llama.cpp genérico instalado; o Ollama (:11434) embarca llama.cpp.
- Importado no Ollama: `ollama create qwen35-uncensored -f /tmp/makai/Modelfile.qwen35-uncensored`
  (Modelfile: FROM <gguf>, temperature 0.7, num_ctx 8192). Listado como `qwen35-uncensored:latest` (5.6 GB).
- Provider no `~/.config/opencode/opencode.json` (backup: `opencode.json.bak-qwen35`):
  `"ollama": { "package": "aisdk:@ai-sdk/openai-compatible", "settings": { "baseURL": "http://127.0.0.1:11434/v1" },
  "models": { "qwen35-uncensored": { "name": "Qwen3.5-9B Uncensored" } } }`.
- Testes: `/api/chat` HTTP 200 (~8,4 s, CPU); `/v1/chat/completions` HTTP 200 (0,34 s com cache).
- **Atenção**: é modelo "thinking" - com `max_tokens` baixo o `content` volta vazio (gasta no reasoning);
  dar margem (ou desativar thinking, se o template permitir) para uso real.
- GPU indisponível (NVML: driver/library mismatch) -> roda em CPU; 9B Q4 em CPU é lento, ok para testes pontuais.

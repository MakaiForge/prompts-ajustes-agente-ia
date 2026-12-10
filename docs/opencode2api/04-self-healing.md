# 04 - Self-healing

## Fluxo
```
Cliente -> Bridge -> upstream
   ao receber 403 / 426 / 404:
     1. atualiza a receita (identidade) e o catálogo;
     2. descarta session id velho e cunha um novo (ses_...);
     3. escala o perfil de tools de core (read, shell) para full;
     4. repete UMA vez.
   se a repetição em forma completa ainda dá 403 FreeTierError:
     -> provável cooldown por IP; suprime novas tentativas por 30s
        (GATE_RETRY_COOLDOWN_MS / GATE_REFRESH_COOLDOWN_MS)
        para não agravar a punição do IP.
```

## Ancoras de gate (shape x rede)
Para não confundir bug de forma com bloqueio de IP, o bridge fixa `GATE_ANCHOR_TOOL_NAMES`
(ex.: `read`) e `GATE_ANCHOR_HEADER_NAMES` independentes da receita, audita o pedido quando chega
um 403, e reporta `X-OpenCode-Gate: shape-rejected` quando faltam ancoras - em vez de culpar a rede.
O `ip-abuse` (mensagem `abusive traffic`) é sempre tratado como rede.

## Diagnóstico
O `x-opencode-log-id` do upstream fica em `/health` -> `identity.gate.lastRejection`.

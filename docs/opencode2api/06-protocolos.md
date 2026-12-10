# 06 - Protocolos suportados

| Endpoint | Protocolo | Observação |
|---|---|---|
| `POST /v1/chat/completions` | OpenAI chat | principal; streaming SSE real |
| `POST /v1/responses` | OpenAI Responses | conforme metadado do catálogo |
| `POST /v1/messages` | Anthropic Messages | para Claude Code / SDK Anthropic |
| `POST /v1/messages/count_tokens` | Anthropic | estimativa 4 chars/token (sem tokenizer) |
| `GET /v1/models` | OpenAI | só modelos grátis ativos |

## Detalhes
- **Streaming**: `stream:true` relaya cada delta do upstream, incluindo `input_json_delta` de tool calls.
- **Tools**: ferramentas do cliente são repassadas com renomeação para evitar colisão
  (`read` -> `read_client` no upstream, restaurado na volta).
- **Reasoning**: tokens de "pensamento" vão em `reasoning_content` (SSE e JSON).
- **Token budget**: modelo de reasoning recebe piso `min(max(pedido,1024)+4096, maxOutput)`
  para não voltar vazio com `finish_reason:"length"`.
- **Parâmetros só-Anthropic** sem equivalente (`thinking`, `top_k`, `metadata`, `container`) são ignorados (logados).
- **Compatibilidade de cliente**: qualquer OpenAI SDK; `base_url=http://127.0.0.1:20129/v1`, `api_key=public`.

# Validação por curl — exemplos reais que funcionaram

## Objetivo
Comandos curl para validar a ponte antes de configurar o OpenCode. Todos executados com sucesso na máquina real em 03/08/2026.

## Healthcheck
```bash
curl -s http://127.0.0.1:8000/healthz
# {"status":"ok","model":"qwen3-coder-30b","cpus":16,"numa_nodes":1,"ctx":65536}
curl -s http://127.0.0.1:8000/v1/models
```

## Chat texto (não-stream)
```bash
time curl -s http://127.0.0.1:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"qwen3-coder-30b","messages":[{"role":"user","content":"Qual a capital do Brasil? Responda em uma frase."}],"max_tokens":100,"temperature":0.2}'
```
Resposta real (~4s):
```json
{"choices":[{"message":{"content":"A capital do Brasil é Brasília."}}],
 "usage":{"prompt_tokens":21,"completion_tokens":8,"total_tokens":29}}
```

## Tool call (não-stream)
```bash
time curl -s http://127.0.0.1:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"qwen3-coder-30b",
       "messages":[{"role":"user","content":"Crie o arquivo /tmp/opencode/teste_tool.txt com o conteudo \"ola mundo tool\" usando a ferramenta."}],
       "tools":[{"type":"function","function":{"name":"create_file","description":"Cria um arquivo com conteudo","parameters":{"type":"object","properties":{"path":{"type":"string"},"content":{"type":"string"}},"required":["path","content"]}}}],
       "tool_choice":"auto","max_tokens":300,"temperature":0.2}'
```
Resposta real (~5s): `message.content` = `None` e
```json
"tool_calls":[{"id":"call_0_6da44549","type":"function",
  "function":{"name":"create_file","arguments":"{\"path\": \"/tmp/opencode/teste_tool.txt\", \"content\": \"ola mundo tool\"}"}}]
```

## Streaming texto
```bash
curl -s -N http://127.0.0.1:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"qwen3-coder-30b","messages":[{"role":"user","content":"Diga oi em 3 palavras."}],"stream":true,"max_tokens":50,"temperature":0.2}'
```
Saída: chunks SSE `data: {...}` com `choices[0].delta.content` incrementais + `data: [DONE]`.

## Streaming tool call
```bash
curl -s -N http://127.0.0.1:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"qwen3-coder-30b",
       "messages":[{"role":"user","content":"Crie o arquivo /tmp/opencode/teste_stream.txt com conteudo \"stream ok\" usando a ferramenta."}],
       "tools":[{"type":"function","function":{"name":"create_file","description":"Cria um arquivo com conteudo","parameters":{"type":"object","properties":{"path":{"type":"string"},"content":{"type":"string"}},"required":["path","content"]}}}],
       "tool_choice":"auto","stream":true,"max_tokens":300,"temperature":0.2}'
```
Resposta real: 1 chunk com `delta.tool_calls` estruturado + 1 chunk `finish_reason:"stop"`. **Nenhum `<tool_call>` cru no stream.**

## Referência rápida do formato
- Body aceito: `model`, `messages`, `temperature` (0-2), `top_p`, `max_tokens` (1-65536), `stream`, `tools`, `tool_choice`, `stop`, `frequency_penalty`, `presence_penalty`.
- Auth: se `QWEN_API_KEY` definida, enviar `Authorization: Bearer <chave>`.
- Erro de inferência: HTTP 500 com `detail`. Sem chave (e ponte com auth): HTTP 401.

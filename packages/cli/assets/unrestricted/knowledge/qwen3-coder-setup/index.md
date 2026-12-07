# Setup Real do Qwen3-Coder Local — PASSO A PASSO EXECUTADO

## Objetivo
Documentar **exatamente o que foi feito e o que funciona** na máquina real para rodar o Qwen3-Coder-30B-A3B como backend do OpenCode. Complementa a categoria teórica `ai-local-inference/` com o que foi verificado na prática — incluindo as armadilhas reais do `llama-cpp-python 0.3.34` que os docs teóricos não previam.

**Estado (03/08/2026): FUNCIONANDO.** Servidor no ar em `127.0.0.1:8000`, ctx 65536, texto + tool call + streaming validados por curl.

## Pasta de trabalho
```
/run/media/cas/2a044838-905d-4ee6-9648-13f900b2a3de/Qwen3-Coder/
├── server.py          # ponte FastAPI + llama-cpp-python (327 linhas, completo)
├── start.sh           # sobe em background + espera /healthz + PID file
├── stop.sh            # para o servidor
├── qwen-server.log    # log do processo
├── qwen-server.pid    # pid file
├── models/Qwen3-Coder-30B-A3B-Instruct-UD-Q4_K_XL.gguf   # 17.6GB
└── venv/              # Python 3.14 + llama-cpp-python 0.3.34 (cu132)
```

## Resumo do que funciona (validado por curl)
| Teste | Resultado |
|---|---|
| `GET /healthz` | `{"status":"ok","cpus":16,"numa_nodes":1,"ctx":65536}` |
| Chat texto | resposta em ~4s (prompt 21 tok → 8 tok out) |
| Tool call non-stream | `tool_calls` estruturado OpenAI (XML Qwen3 convertido) |
| Streaming texto | chunks SSE `data: {...}` incrementais |
| Streaming tool call | chunk único estruturado, SEM XML cru vazando |
| Auto-offload GPU | 18-24 camadas conforme VRAM livre (não estoura com SD WebUI aberto) |

## Arquivos desta categoria
- `index.md` — este passo a passo resumido
- `instalacao.md` — instalação real passo a passo (venv, CUDA 13, wheel cu132, download do modelo)
- `server-real.md` — o `server.py` real comentado (auto-CPU/NUMA, auto-offload, parsing XML)
- `armadilhas-llama-cpp-python.md` — diferenças reais da API 0.3.34 que quebram os docs teóricos
- `openai-compatible-curl.md` — exemplos curl de validação (texto, tool, stream) com respostas reais

## Próximos passos pendentes
1. Configurar `opencode.json` com provider `local` → `@ai-sdk/openai-compatible` apontando `http://127.0.0.1:8000/v1` (ver `ai-local-inference/opencode-integration.md` — usar `"api"` em vez de `options.baseURL` por causa do bug sdkKey #5674).
2. Testar o OpenCode de verdade apontando para a ponte.
3. Medir tok/s com 1 socket e revalidar quando o 2º CPU chegar (auto-NUMA já implementado).

## O que NÃO se aplica
- Não usa Ollama/LM Studio/llama-server — é a ponte própria.
- Não é doc teórico — é o registro do que foi executado e validado.
- Os parâmetros `cache_type_k/cache_type_v` e `create_chat_completion_stream` dos docs teóricos estão DESATUALIZADOS na 0.3.34 (ver `armadilhas-llama-cpp-python.md`).

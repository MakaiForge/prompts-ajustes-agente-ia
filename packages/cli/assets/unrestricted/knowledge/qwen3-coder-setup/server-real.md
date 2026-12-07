# server.py Real — A Ponte que Funciona (03/08/2026)

## Objetivo
O `server.py` completo, funcional, com as decisões reais que fizeram funcionar. Caminho: `/run/media/cas/2a044838-905d-4ee6-9648-13f900b2a3de/Qwen3-Coder/server.py`.

## Como funciona (arquitetura real)
1. **Auto-CPU/NUMA** via `/proc/cpuinfo`: conta `physical id` + `core id` → (físicos, lógicos, nós). `n_threads = físicos` (HT não ajuda token-gen), `numa = n_nodes > 1`.
2. **Auto-offload GPU** (`detect_gpu_layers`): lê VRAM livre do `nvidia-smi`, calcula quantas das 48 camadas cabem (pesos 341MB/camada + KV 1.9MB/camada/1k tokens + folga 1.2GB). **Nunca estoura** — se o SD WebUI estiver aberto, desce as camadas automaticamente.
3. **`type_k=8, type_v=8`** = `GGML_TYPE_Q8_0` (KV quantizado — quase corta o custo de RAM pela metade). Na 0.3.34 são **ints**, não strings `"q8_0"`.
4. **Flash attention** ligada (`flash_attn=True`) — big win no prefill.
5. **Parsing XML Qwen3 → tool_calls OpenAI** (`parse_qwen3_tool_calls`): o modelo emite tool calls em XML nativo; a ponte converte para o formato `tool_calls` que o OpenCode/AI SDK entende.
6. **Streaming com detecção de tool call**: se a resposta começa com `<tool_call>`, bufferiza tudo e emite UM chunk estruturado (o cliente nunca vê o XML cru); senão, streama texto normalmente.

## Parâmetros do Llama (verificados nesta versão)
```python
Llama(
    model_path=MODEL_PATH,
    n_ctx=CONTEXT,          # 65536 default (env QWEN_CONTEXT)
    n_threads=n_threads,    # núcleos físicos
    n_threads_batch=n_threads,
    n_gpu_layers=n_gpu_layers,  # auto-detecção por VRAM livre (env QWEN_GPU_LAYERS força)
    flash_attn=True,
    type_k=8, type_v=8,     # GGML_TYPE_Q8_0
    numa=numa,              # bool: True se >1 nó NUMA
    verbose=False,
)
```

## Decision log — o que foi corrigido até funcionar
| Problema | Causa | Solução |
|---|---|---|
| `n_gpu_layers=-1` → OOM | `-1` = TODAS as camadas na GPU (17.6GB > 12GB VRAM) | offload parcial auto-calculado |
| `cache_type_k="q8_0"` → erro | na 0.3.34 é `type_k`/`type_v` e recebe **int** enum | `type_k=8, type_v=8` (GGML_TYPE_Q8_0=8) |
| `create_chat_completion_stream` → AttributeError | na 0.3.34 **não existe**; streaming é via `create_chat_completion(stream=True)` | wrapper `chat_completion_stream` |
| Tool call vinha em texto `<tool_call>` | Qwen3 usa XML nativo; llama-cpp-python 0.3.34 não parseia | `parse_qwen3_tool_calls` converte p/ OpenAI |
| Streaming de tool call vazava XML cru | primeiro chunk só tem `role: assistant` (sem content) | bufferizar até primeiro conteúdo real, detectar `<tool_call>` |
| `llm.n_gpu_layers` → AttributeError | não é atributo público do objeto | remover do print |
| `QWEN_GPU_LAYERS` default "0" | env default vencendo a auto-detecção | default `""` → `or detect_gpu_layers()` |

## Env vars
| Env | Default | Uso |
|---|---|---|
| `QWEN_MODEL` | `models/Qwen3-Coder-30B-A3B-Instruct-UD-Q4_K_XL.gguf` | caminho do GGUF |
| `QWEN_CONTEXT` | `65536` | tamanho do contexto |
| `QWEN_HOST` | `127.0.0.1` | bind host |
| `QWEN_PORT` | `8000` | porta |
| `QWEN_GPU_LAYERS` | auto | força nº de camadas GPU |
| `QWEN_API_KEY` | vazio | se preenchido, exige `Authorization: Bearer <chave>` |

## Endpoints
- `GET /v1/models` → id `qwen3-coder-30b`
- `GET /health` e `/healthz` → status + cpus + numa_nodes + ctx
- `POST /v1/chat/completions` → OpenAI-compat (stream SSE ou JSON)
- CORS liberado (`*`), para o OpenCode/ferramentas locais

## Código (essencial)
```python
def parse_qwen3_tool_calls(content):
    calls = []
    for block in re.findall(r"<tool_call>\s*(.*?)\s*</tool_call>", content, re.S):
        m = re.search(r"<function=([^>]+)>", block)
        if not m:
            continue
        name = m.group(1).strip()
        params = {}
        for pm in re.finditer(r"<parameter=([^>]+)>\s*(.*?)\s*</parameter>", block, re.S):
            params[pm.group(1).strip()] = pm.group(2).strip()
        arguments = json.dumps(params, ensure_ascii=False)
        calls.append({
            "id": f"call_{len(calls)}_{uuid.uuid4().hex[:8]}",
            "type": "function",
            "function": {"name": name, "arguments": arguments},
        })
    return calls
```

## start.sh / stop.sh
`start.sh` exporta `QWEN_CONTEXT=65536`, `QWEN_PORT=8000`, `QWEN_HOST=127.0.0.1`, sobe via `setsid nohup` em background, salva PID, faz polling do `/healthz` (60×2s) e avisa quando pronto. `stop.sh` mata pelo PID file. Logs em `qwen-server.log`.

**Importante**: para iniciar de forma estável fora do OpenCode, usar `setsid`/`disown` — processo `&` simples morre quando o shell do agente fecha.

# Ponte Própria: FastAPI + llama-cpp-python

## Objetivo
Construir a aplicação própria que expõe o Qwen3-Coder-30B-A3B via API OpenAI-compatível (`/v1/chat/completions`) para o OpenCode consumir. Motor: `llama-cpp-python` (bindings Python do llama.cpp) + FastAPI/Uvicorn. É a opção escolhida pelo usuário — sem Ollama, sem LM Studio, sem depender do binário `llama-server`.

## Conceitos-chave
- `llama-cpp-python` permite carregar o GGUF como biblioteca e chamar `create_chat_completion` diretamente, com controle fino de tool calling e streaming.
- O pacote também já traz um server OpenAI-compatível embutido (`pip install llama-cpp-python[server]`, `python3 -m llama_cpp.server --model ...`), mas a ponte própria dá controle total (NUMA, cache, healthcheck, multi-model).
- GPU (cuBLAS): build com `CMAKE_ARGS="-DGGML_CUDA=on" FORCE_CMAKE=1`. Ou usar wheel pré-compilado (índice `https://abetlen.github.io/llama-cpp-python/whl/cu124` etc.) — MUITO mais rápido e evita compilar.
- Roda no processo Uvicorn na porta 8000; OpenCode aponta `baseURL: http://127.0.0.1:8000/v1`.

## Como funciona

### 1. Instalação (CachyOS/Arch)
```bash
# Pré-compilado com CUDA 12.x (recomendado para não compilar):
uv venv .venv
uv pip install "llama-cpp-python[server]" \
  --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cu124
# OU build da fonte (controla backend do ggml):
CMAKE_ARGS="-DGGML_CUDA=on" FORCE_CMAKE=1 uv pip install "llama-cpp-python[server]"
```

### 2. Servidor pronto (se não quiser customizar)
```bash
python3 -m llama_cpp.server --model models/qwen3-coder-30b.gguf \
  --n_gpu_layers auto \
  --chat_format chatml \
  --chat_template_kwargs '{"enable_thinking": true}' \
  --host 127.0.0.1 --port 8000
# Tudo configurável via env vars (MODEL, N_GPU_LAYERS, ...) ou --config_file JSON.
```

### 3. Ponte própria (aplicação real, esqueleto)
```python
# server.py
from llama_cpp import Llama
from fastapi import FastAPI
from pydantic import BaseModel

llm = Llama(
    model_path="models/qwen3-coder-30b.gguf",
    n_gpu_layers=-1,          # auto: o que couber na VRAM
    n_ctx=65536,              # tem que bater com o limit.context do opencode
    chat_format="chatml",
    verbose=False,
)

app = FastAPI()

class ChatRequest(BaseModel):
    messages: list[dict]
    tools: list[dict] | None = None
    temperature: float = 0.7
    max_tokens: int = 8192

@app.post("/v1/chat/completions")
def chat(req: ChatRequest):
    result = llm.create_chat_completion(
        messages=req.messages,
        tools=req.tools,
        temperature=req.temperature,
        max_tokens=req.max_tokens,
        stream=False,
    )
    return result  # já é formato OpenAI-compatível

@app.get("/v1/models")
def models():
    return {"object": "list", "data": [{"id": "qwen3-coder-30b", "object": "model"}]}
```
Rodar com `uvicorn server:app --host 127.0.0.1 --port 8000`.

### 4. Streaming (importante pro OpenCode)
Adicionar `stream=True` com `StreamingResponse` (SSE), ou usar `create_chat_completion_stream`. O provider `@ai-sdk/openai-compatible` espera SSE `data: {...}` — o formato do `llama-cpp-python` já é compatível.

### 5. Tool calling
`create_chat_completion(..., tools=req.tools)` retorna `tool_calls` no formato OpenAI. O Qwen3-Coder-30B-A3B tem formato de function call nativo; usar o quant da Unsloth (tem o fix de tool calling). Garantir `chat_format="chatml"` ou template jinja do modelo.

## Ideias reutilizáveis para MakaiCode
- Guardar o esqueleto como template em `templates/` para gerar bridges novas.
- Usar `/v1/models` para o OpenCode listar o modelo automaticamente.

## O que NÃO se aplica
- A ponte própria E o `llama-server` não devem rodar juntos na mesma porta (colisão).
- Não é pra subir como daemon de produção ainda — primeiro testar tool calling via `opencode` com contexto pequeno.
- `stream=False` é aceito pelo OpenCode mas sem streaming o TUI fica sem preview de tokens — preferir stream.

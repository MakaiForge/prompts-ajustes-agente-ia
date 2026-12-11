# Armadilhas Reais do llama-cpp-python 0.3.34 (verificadas na prática)

## Objetivo
Diferenças reais da API `llama-cpp-python 0.3.34` (bundled llama.cpp de jun/2026) que **quebram os docs teóricos** e as receitas antigas. Tudo abaixo foi encontrado e corrigido na prática em 03/08/2026.

## 1. `n_gpu_layers=-1` ≠ "auto" como no llama-server
No `llama-server` CLI, `-ngl -1` = "cabe tudo o que couber". No `llama-cpp-python`, **`n_gpu_layers=-1` = TODAS as camadas na GPU**.
- Resultado real: `cudaMalloc failed: out of memory` (modelo 17.6GB inteiro tentando entrar na RTX 3060 12GB).
- Solução: calcular explicitamente quantas camadas cabem na VRAM livre (auto-offload), ex.: 18-24 de 48.

## 2. KV cache quantizado: `type_k`/`type_v`, e são INTS
- Docs antigos: `cache_type_k="q8_0"`, `cache_type_v="q8_0"` → **TypeError** (`'str' object cannot be interpreted as an integer`).
- 0.3.34: parâmetros são **`type_k`** e **`type_v`** e recebem o valor do enum `GGML_TYPE`.
- Valor real: `GGML_TYPE_Q8_0 == 8` (confirmado: `llama_cpp.GGML_TYPE_Q8_0` → `8`, já é `int`).
- Uso: `Llama(..., type_k=8, type_v=8)`.
- Obs: `GGMLType` NÃO existe em `llama_cpp` (ImportError) — os valores são expostos como constantes `GGML_TYPE_*`.

## 3. Não existe `create_chat_completion_stream`
- Docs antigos: `llm.create_chat_completion_stream(...)` → **AttributeError** (`Did you mean: 'create_chat_completion'?`).
- 0.3.34: o streaming é feito por **`create_chat_completion(..., stream=True)`**, que retorna um iterator de chunks. `stream=False` retorna dict.
- Consequência: o wrapper de streaming precisa chamar `create_chat_completion(messages=..., stream=True)`.

## 4. Tool calling do Qwen3: formato XML nativo, não parseado
- O chat template Jinja do GGUF gera tool calls em **XML nativo**:
  ```xml
  <tool_call>
  <function=create_file>
  <parameter=path>
  teste.txt
  </parameter>
  <parameter=content>
  ola mundo
  </parameter>
  </function>
  </tool_call>
  ```
- `llama-cpp-python 0.3.34` retorna isso como `message.content` em texto puro — **não** popula `message.tool_calls`.
- Solução: regex no server.py (`parse_qwen3_tool_calls`) converte XML → `tool_calls` OpenAI (`{"id","type","function":{"name","arguments"}}` com `arguments` em JSON string).
- Não há handler registrado para Qwen3 (`chat_format` vira `chat_template.default`); os handlers conhecidos (`functionary`, `chatml`, etc.) não cobrem o Qwen3.

## 5. Primeiro chunk do streaming só tem role, sem content
- No stream, o primeiro chunk é `delta: {"role": "assistant"}` (sem `content`).
- Detectar tool call olhando só o primeiro chunk → sempre falha (texto vazio) → **XML cru vaza para o cliente**.
- Solução: acumular chunks até ter o primeiro conteúdo real; então decidir se começa com `<tool_call>` (bufferiza tudo + emite estruturado) ou texto (replay).

## 6. `numa` é bool, não string
- Docs antigos citam `--numa distribute` (CLI). No Python: `numa=True` basta — o llama.cpp espalha pelos nós automaticamente. Com 1 socket é inofensivo.
- `numactl` não é necessário no sistema.

## 7. `llm.n_gpu_layers` não é atributo público
- `Llama` object não expõe `n_gpu_layers` → AttributeError em print. Ler do retorno de `build_llama` ou das env vars.

## 8. Chat template / metadata
- Template Jinja do modelo fica em `llm.metadata["tokenizer.chat_template"]`.
- `llm.tokenizer` é uma função, não um objeto — não tem `.apply_chat_template` nem `.eos_token`. Usar `llm.token_eos()` e `llm.token_bos()`.
- `Jinja2ChatFormatter` pode ser instanciado com eos/bos strings para preview do prompt.

## 9. Background process no Linux
- `nohup ./venv/bin/python server.py &` morre quando o shell do agente fecha.
- Usar `setsid nohup ... & disown` (ou o `start.sh` que já faz isso) — o processo sobrevive ao terminal.

## Padrão que funciona (resumo)
```python
llm = Llama(
    model_path="...gguf",
    n_ctx=65536,
    n_gpu_layers=18,   # auto: calcular pela VRAM livre
    flash_attn=True,
    type_k=8, type_v=8,
    numa=True,
)
res = llm.create_chat_completion(messages=messages, stream=False, tools=tools)  # dict
for chunk in llm.create_chat_completion(messages=messages, stream=True, tools=tools):  # iterator
    ...
```

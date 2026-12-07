# llama.cpp — Build e Uso do llama-server

## Objetivo
Como compilar o llama.cpp do jeito certo para a máquina (CachyOS, Arch, NVIDIA) e usar o `llama-server` (binário nativo) como alternativa à ponte Python. O `llama-server` já expõe `/v1/chat/completions` OpenAI-compatível e é a opção mais robusta se o build com CUDA for feito corretamente.

## Conceitos-chave
- Build com `GGML_CUDA=ON` para usar a RTX 3060 no prefill (flash-attn) — experts vão para a RAM.
- Flags essenciais: `--ctx-size`, `--n-gpu-layers`, `--numa`, `--parallel`, `--cache-type-k/v`, `--mlock`.
- O server de 2026 tem `/v1/responses`, `/v1/embeddings`, `/metrics` (Prometheus), `/healthz`.
- Tool calling do Qwen3-Coder foi corrigido via `--jinja` nos quants da Unsloth (30B-A3B já vem com o fix).

## Como funciona

### Instalação no Arch/CachyOS (AUR)
O `llama.cpp` está no AUR com build CUDA opcional. Também dá pra compilar da fonte:

```bash
# Pacote AUR (binário com CUDA):
paru -S llama.cpp-cuda
# ou do source (controle total):
git clone https://github.com/ggml-org/llama.cpp
cmake llama.cpp -B llama.cpp/build \
    -DBUILD_SHARED_LIBS=OFF -DGGML_CUDA=ON -DLLAMA_CURL=ON \
    -DCMAKE_BUILD_TYPE=Release
cmake --build llama.cpp/build -j --target llama-server
```

### Download do modelo
```bash
# Via huggingface-cli (vem com o HF Hub)
huggingface-cli download unsloth/Qwen3-Coder-30B-A3B-Instruct-GGUF \
    --include "*UD-Q4_K_XL*" --local-dir models/qwen3-coder-30b
# Direto do llama-cli (precisa LLAMA_CURL=ON):
llama-cli -hf unsloth/Qwen3-Coder-30B-A3B-Instruct-GGUF:Q4_K_XL --jinja -ngl 99
```

### Rodando o servidor
Configuração alvo para esta máquina (1 socket hoje, dual-socket depois):

```bash
llama-server -m models/qwen3-coder-30b/qwen3-coder-30b-a3b-instruct-ud-q4_k_xl.gguf \
    --jinja \
    --ctx-size 65536 \
    --n-gpu-layers auto \
    --parallel 1 \
    --numa distribute \
    --flash-attn on \
    --cache-type-k q8_0 --cache-type-v q8_0 \
    --threads 16 --threads-batch 32 \
    --host 127.0.0.1 --port 8080
```

Testar:
```bash
curl http://127.0.0.1:8080/v1/models
curl http://127.0.0.1:8080/health
```

### Flags essenciais (referência rápida)
| Flag | Função | Nesta máquina |
|---|---|---|
| `-c, --ctx-size N` | Tamanho do contexto | `65536` (0 = usa do modelo) |
| `-ngl, --n-gpu-layers` | Camadas na VRAM | `auto` (deixa encher sem estourar) |
| `--numa TYPE` | `distribute`/`isolate`/`numactl` | `distribute` **quando o 2º CPU chegar** |
| `-np, --parallel N` | Slots simultâneos | `1` (single-user) |
| `-ctk/-ctv` | KV cache dtype | `q8_0` (corta KV pela metade) |
| `--mlock` | Trava modelo na RAM (evita swap) | ativar com `--no-mmap` para fiar |
| `-t, --threads` | Threads de geração | ~núcleos físicos (16) |
| `-fa, --flash-attn` | Flash attention | `on` |

### Dicas do server 2026
- `--fit` liga auto-ajuste de memória por padrão; `--fit-target` controla a margem de VRAM.
- Se `--n-gpu-layers auto` deixar a GPU estourar no prefill, baixar `--ctx-size` primeiro, depois `--n-gpu-layers`.
- Em multi-GPU (futuro), `--split-mode layer` é o mais simples; `--tensor-split` para GPUs desiguais.
- `/metrics` expõe scheduler/cache/draft metrics em formato Prometheus — útil pra monitorar.

## Ideias reutilizáveis para MakaiCode
- Script de systemd para o servidor subir como serviço (Type=simple, Restart=on-failure).
- Healthcheck via `/healthz` antes de conectar o agente.

## O que NÃO se aplica
- Este doc é sobre o binário `llama-server`. A ponte própria em Python (FastAPI + llama-cpp-python) está em `llama-cpp-python-bridge.md` — escolha UMA delas, não as duas ao mesmo tempo na mesma porta.
- Não cobre configuração de multi-GPU real (só tem 1 GPU).
- Ollama/LM Studio continuam descartados.

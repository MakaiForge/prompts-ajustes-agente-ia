# Instalação Real — Passo a Passo Executado (03/08/2026)

## Objetivo
Reproduzir a instalação real na máquina (CachyOS/Arch, Python 3.14, CUDA 13.3.1). Este é o **procedimento que funcionou**, com as armadilhas reais.

## Ambiente da máquina
- CPU: Xeon E5-2698 v3 (16C/32T físicos) — dual-socket com SÓ 1 CPU instalado (1 nó NUMA: 0-31)
- GPU: RTX 3060 12GB (driver 610.43.03)
- RAM: 62GB (37GB disponíveis)
- SO: CachyOS/Arch, Python 3.14.6 (`/usr/bin/python3`), `uv` NÃO instalado → usar pip do venv
- CUDA: `cuda 13.3.1-1` (pacote pacman) → `libcudart.so.13`; nvcc em `/opt/cuda/bin/nvcc`
- `numactl` NÃO instalado (não é necessário — `numa=True` no llama-cpp-python é interno)
- `nvidia-utils`, `opencl-nvidia`, `lib32-nvidia-utils` instalados

## Passo 1 — Criar venv
```bash
cd /run/media/cas/2a044838-905d-4ee6-9648-13f900b2a3de/Qwen3-Coder
/usr/bin/python3 -m venv venv        # Python 3.14, pip 26.1.2
```

## Passo 2 — Instalar o pacote cuda do sistema (SE NECESSÁRIO)
O wheel cu124 falha com `libcudart.so.12: cannot open shared object file` porque o sistema tem **CUDA 13** (só `libcudart.so.13`). Instalar o pacote CUDA do repositório:
```bash
sudo pacman -S cuda      # (senha: cas)  → traz CUDA 13.3.1-1
```

## Passo 3 — Instalar llama-cpp-python com backend cu132
```bash
./venv/bin/pip install "llama-cpp-python[server]" \
  --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cu132/
```
- Wheel baixado: `llama_cpp_python-0.3.34-py3-none-manylinux_2_35_x86_64.whl` (~860MB)
- Wheels são `py3-none` → **funcionam com Python 3.14** sem compilar nada
- **Importante**: a index é a do CUDA 13.2 (`/whl/cu132/`), NÃO a `cu124` dos docs teóricos
- Validação: `nvidia-smi` deve mostrar o processo; `ggml_cuda_init: found 1 CUDA devices (Total VRAM: 11907 MiB)`

Se não existir wheel cu132 para o Python, build da fonte:
```bash
CMAKE_ARGS="-DGGML_CUDA=on" FORCE_CMAKE=1 ./venv/bin/pip install llama-cpp-python
```

## Passo 4 — Baixar o modelo
```bash
./venv/bin/pip install "huggingface_hub[cli]"
./venv/bin/hf download unsloth/Qwen3-Coder-30B-A3B-Instruct-GGUF \
  Qwen3-Coder-30B-A3B-Instruct-UD-Q4_K_XL.gguf --local-dir models/
```
- Repo: `unsloth/Qwen3-Coder-30B-A3B-Instruct-GGUF`
- Escolhido: **UD-Q4_K_XL** (17,665,334,432 bytes ≈ 17.6GB) — Unsloth Dynamic 2.0 com fix de tool calling
- Alternativa: `Q4_K_M` (18.6GB)
- Se travar: `HF_XET_HIGH_PERFORMANCE=1` (o antigo `HF_HUB_ENABLE_HF_TRANSFER` está deprecado), ou download direto via URL `resolve/...` com `wget -c`

## Passo 5 — Verificar GPU offload
```bash
./venv/bin/python -c "
from llama_cpp import Llama
llm = Llama(model_path='models/Qwen3-Coder-30B-A3B-Instruct-UD-Q4_K_XL.gguf',
            n_ctx=1024, n_threads=8, n_gpu_layers=20, type_k=8, type_v=8)
"
```
Deve logar `ggml_cuda_init` OK e `offloaded 20/49 layers to GPU`.

## Custos medidos
- Carregamento: **2.7s** (mmap do GGUF, ~17.6GB)
- VRAM por camada offloaded: **~341MB** (Q4_K_XL): 20 layers = 6.8GB, 28 layers = 9.5GB
- KV cache q8_0: **~1.9MB por camada por 1000 tokens**
- Disco: 239G total, 107G livres (modelo + venv + wheel ≈ 21GB)

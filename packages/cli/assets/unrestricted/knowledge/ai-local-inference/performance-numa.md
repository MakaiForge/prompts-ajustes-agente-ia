# Performance e NUMA — Tokens/s, RAM, Dual-Socket

## Objetivo
Calcular e otimizar a performance da inferência local nesta máquina específica: Xeon E5-2698 v3 (Haswell-EP, DDR4-2133, quad-channel por socket) + RTX 3060 12GB. Cobrir orçamento de RAM, velocidade esperada e a configuração NUMA para quando o 2º CPU chegar.

## Conceitos-chave
- **Banda de memória é o gargalo** da geração de tokens (especialmente MoE, que lê ~1.7GB/token da RAM).
- Hoje: 1 socket, 4 canais DDR4-2133 → ~60GB/s. Com 2º CPU (8 canais) → ~120GB/s. Tokens/s ≈ dobra.
- MoE 30B-A3B: weights na RAM (~18.6GB Q4_K_M), experts ativos lidos por token, GPU faz o prefill (prompt) com flash-attn.
- **KV cache**: a cada token, ~1.7GB/token de RAM para o KV em f32; com KV quantizado (`q8_0`) cai pela metade. Fórmula: pesos + KV ≈ memória total.

## Como funciona

### Orçamento de RAM (pesos 17.3–18.6GB + KV)
| ctx (tokens) | RAM total aprox. (KV f32) | KV q8_0 |
|---|---|---|
| 16k | ~22GB | ~19.5GB |
| 32k | ~27GB | ~22GB |
| **64k** | **~38GB** | **~27.7GB** |
| 128k | ~60GB | ~39GB |

**Alvo**: 64k tokens (~38GB) com folga no sistema. 128k só com 80GB de RAM. KV quantizado (`--cache-type-k q8_0 --cache-type-v q8_0`) recomenda-se para sobrar RAM.

### Velocidade esperada (Qwen3-Coder-30B-A3B)
- Hoje (1 socket, ~60GB/s): **15–25 tok/s**.
- Com 2º CPU (8 canais, ~120GB/s): **25–40 tok/s**.
- Prompt/prefill usa GPU (RTX 3060, flash-attn): milhares de tok/s no prefill — o gargalo é geração, não o prompt.
- Denso 14B (~9GB) roda ~5 tok/s com offload RAM — pior por token que o MoE; não usar.

### Configuração NUMA (quando o 2º CPU chegar)
```bash
llama-server -m model.gguf \
    --numa distribute \
    --threads 32 --threads-batch 32 \
    --ctx-size 65536 --n-gpu-layers auto
```
- `--numa distribute`: distribui execução entre os nós (evita threads cruzando sockets e perdendo banda).
- `--numa isolate`: threads só no nó onde começou.
- `--numa numactl`: usa a CPU map do numactl (para pinning manual).
- Dica do projeto llama.cpp: ao mudar `--numa`, limpar o page cache (`echo 3 > /proc/sys/vm/drop_caches`) antes de medir.
- `--threads` deve subir com o 2º CPU (32 físicos no total).

### Fluxo de otimização (ordem)
1. Medir baseline com `--parallel 1`, `--ctx-size 65536`, `--n-gpu-layers auto`, `--flash-attn on`.
2. Se VRAM estourar no prefill: reduzir `--ctx-size` primeiro; depois `--n-gpu-layers`; último recurso KV quantizado.
3. Conferir via `/metrics` (Prometheus) e `nvidia-smi`.
4. Adicionar `--numa distribute` só quando o 2º CPU estiver instalado.
5. Opcional futuro: speculative decoding com modelo pequeno (draft) para 2–3x na geração.

## Ideias reutilizáveis para MakaiCode
- O mesmo cálculo de banda/cache serve para dimensionar o motor de render + inferência simultânea (SD WebUI não fica aberto o tempo todo; ao fechar, 12GB VRAM ficam livres para a IA).
- Script de benchmark para medir tok/s antes/depois de cada mudança de hardware.

## O que NÃO se aplica
- Não há overclock de RAM: E5-2698 v3 e memória Xeon (DDR4-2133 ECC RDIMM) não aceitam XMP/OC confiável.
- `--numa` não muda nada com 1 CPU só — não ativar antes do 2º socket.
- `--split-mode`/`--tensor-split` são para múltiplas GPUs; aqui só há 1 RTX 3060.

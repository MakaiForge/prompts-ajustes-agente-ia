# Qwen3-Coder-30B-A3B — Modelo, Quants e Download

## Objetivo
Documentar o modelo escolhido para a inferência local, as opções de quantização e onde baixar, com foco em tool calling e custo de RAM/VRAM.

## Conceitos-chave
- **Qwen3-Coder-30B-A3B-Instruct**: MoE com 30.5B total / 3.3B ativos por token. Treinado para coding agêntico (CLINE, Qwen Code, etc.) e tool calling. Contexto nativo 256k, extensível a 1M (Yarn).
- **MoE = rápido para gerar, pesado para carregar**: só 3.3B de experts são ativos por token, mas os pesos todos ficam na RAM. Leitura ~1.7GB por token gerado de RAM.
- Tool calling: o quant da **Unsloth** já vem com o fix de tool calling via `--jinja` (serve com llama-server). Quants de terceiros (tensorblock, lucataco) funcionam com llama.cpp a partir do commit b5753.
- Quant ideal para 30B-A3B: **Q4_K_M (~18.6GB)** é o balanceado recomendado; **UD-Q4_K_XL** da Unsloth tem melhor acurácia de quant (Dynamic 2.0).

## Como funciona

### Tamanhos por quant (tensorblock/Qwen_Qwen3-Coder-30B-A3B-Instruct-GGUF)
| Quant | Tamanho | Veredicto |
|---|---|---|
| Q2_K | 11.3GB | qualidade ruim, não recomendar |
| Q3_K_S / Q3_K_M | 13.3–14.7GB | perda alta |
| Q4_0 | 17.3GB | legado, prefira Q3_K_M |
| Q4_K_S | 17.5GB | bom para espaço |
| **Q4_K_M** | **18.6GB** | **recomendado (balanceado)** |
| Q5_K_S | 19.8GB | qualidade alta, mais RAM |

### Download
```bash
# Unsloth (fix de tool calling + quant melhor):
huggingface-cli download unsloth/Qwen3-Coder-30B-A3B-Instruct-GGUF \
    --include "*UD-Q4_K_XL*" --local-dir models/qwen3-coder-30b
# ou Q4_K_M:
huggingface-cli download tensorblock/Qwen_Qwen3-Coder-30B-A3B-Instruct-GGUF \
    --include "*Q4_K_M*" --local-dir models/qwen3-coder-30b
```
> No Arch: `sudo pacman -S huggingface-hub` (ou `uv pip install huggingface_hub hf_transfer`) e usar `HF_HUB_ENABLE_HF_TRANSFER=1` para acelerar download.

### No llama.cpp
```bash
llama-cli -hf unsloth/Qwen3-Coder-30B-A3B-Instruct-GGUF:Q4_K_XL \
    --jinja -ngl auto --ctx-size 65536 --temp 0.7 --min-p 0.0 --top-p 0.80 --top-k 20 --repeat-penalty 1.05
```
- `--jinja` é obrigatório para o template chat do Qwen3 (deve ser automático nos GGUFs novos).
- Parâmetros de sampling recomendados pela Unsloth para o 30B-A3B: `--temp 0.7 --min-p 0.0 --top-p 0.80 --top-k 20 --repeat-penalty 1.05`.

### Tool calling / function calling
- O formato é nativo: o modelo emite `tool_calls` no formato OpenAI.
- **Fix universal (Unsloth)**: os quants 30B-A3B já incluem o fix. Para o 480B-A35B é preciso `--chat-template-file` com o `chat_template.jinja` novo.
- Se tool calling falhar com quant antigo → baixar o quant novo da Unsloth (substitui o arquivo) e reiniciar a ponte.
- `chat_format="chatml"` no llama-cpp-python, ou usar o template jinja embutido no GGUF.

## Ideias reutilizáveis para MakaiCode
- Download via `huggingface-cli --local-dir` com padrão de include — mesmo pattern para futuros modelos (ex.: um 3B/8B denso para speculative decoding).
- Roteiro de teste de tool calling (pedir pro modelo criar arquivo) antes de confiar no agente.

## O que NÃO se aplica
- Não é o Qwen3-Coder-14B (não existe) nem o 480B (muito grande para 62GB RAM). A família é 30B-A3B / 80B-A8B / 480B-A35B.
- Não usar quants abaixo de Q3_K_M em produção (perda de tool calling visível).
- Se a VRAM de 12GB não couber todo o offload, `-ngl auto` resolve; não force `-ngl all` sem conferir /metrics.

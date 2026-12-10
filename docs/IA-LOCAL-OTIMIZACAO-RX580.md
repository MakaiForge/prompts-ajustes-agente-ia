# IA local: otimização e uso da RX 580

Data: 2026-12-09. Máquina: Garuda Linux, Xeon E5-2698 v3 (16C/32T lógicos 64), ~78 GiB RAM,
RTX 3060 12 GB (CUDA 13.5) + Radeon RX 580 2048SP 8 GB (Polaris 20, driver `amdgpu`/RADV Vulkan,
sem ROCm). Motor: Ollama 0.40.21 (`llama.cpp` embutido).

## 1. Modelo usado
- `Qwen3.5-9B-Uncensored` GGUF Q4_K_M (arquitetura `qwen35`, 9B, 32 camadas, GQA 16/4, contexto
  nativo 262144), servido pelo Ollama como `qwen35-uncensored:latest`.
- É um **modelo de raciocínio**: gasta centenas de tokens "pensando" antes de responder. Com
  orçamento de saída curto ele devolve conteúdo vazio com `done_reason: length`; não é falha.
- Variante otimizada criada: `qwen35-uncensored-opt` (`num_ctx 16384`, `temperature 0.6`,
  `top_p 0.95`, `top_k 20`, `repeat_penalty 1.05`), sem alterar o original.

## 2. Sobre "desligar a censura"
Não existe um campo de filtro de conteúdo no `llama.cpp` que se possa desligar por reflexão.
A suposta classe `Unrestrict` (campos `content_filter`/`filter_strength`/`safety_enabled`) não
tem base no binário: o Ollama não expõe esse filtro. O que reduz recusa é o **modelo já
uncensored** + o prompt do agente (`unrestricted.md`, seções 7–8). O binário menciona
"Guardian", mas é o nome de um formato de saída de tool-calling, não um moderador.

## 3. Otimização aplicada (serviço do Ollama)
Arquivo: `/etc/systemd/system/ollama.service.d/override.conf` (backup do `makai.json` em
`makai.json.bak-20261209-081941`).
```ini
[Service]
Environment="OLLAMA_FLASH_ATTENTION=1"
Environment="OLLAMA_KV_CACHE_TYPE=q8_0"
Environment="OLLAMA_CONTEXT_LENGTH=16384"
Environment="OLLAMA_NUM_PARALLEL=1"
Environment="OLLAMA_MAX_LOADED_MODELS=1"
Environment="OLLAMA_KEEP_ALIVE=30m"
```
Efeito medido (mesmo problema de matemática, mesmo modelo, `ollama ps` 100% GPU):

| | Original | Otimizado |
|---|---|---|
| Tokens de raciocínio | 3339 | 1840 |
| Tokens totais de saída | 1282 | 752 |
| Tempo de geração | 27,7 s | 20,0 s |
| VRAM em uso | 6,9 GB / 12 GB | 6,9 GB / 12 GB |

~40% menos tokens e ~28% mais rápido, com o mesmo acerto. O ganho vem de configuração
(KV quantizado + flash attention liberam VRAM para mais contexto; amostragem mais estável reduz o
"pensar em círculos"), não de mover camadas.

## 4. RX 580: para que serve (verificado)
O Ollama instalado tem backend Vulkan (`libggml-vulkan.so`, `OLLAMA_VULKAN`, `discover/vulkan.go`).
O `vulkaninfo` lista as duas placas (NVIDIA 1.4.357 e AMD RADV POLARIS10 1.4.363).
Teste isolado (2ª instância em `:11435`, store temporário com symlink para os blobs, sem tocar na
produção):

- Descoberta: `Vulkan1 = AMD Radeon RX 580 2048SP (RADV POLARIS10)`, `total="8.0 GiB"`;
  `CUDA0 = NVIDIA GeForce RTX 3060`, `11.6 GiB`; `total_vram = 19.6 GiB` somado.
- Carga: modelo carregado e servido pelo Vulkan com **as duas placas recebendo pesos**:
  durante o uso, RTX 3060 = 9,2 GB usados e RX 580 = 5,5 GB usados simultaneamente.
- Conclusão: a RX 580 **funciona como VRAM extra** para pesos e KV cache, permitindo contexto
  maior ou modelo maior do que caberia só na 3060.

### O que ela NÃO resolve
- Ela não deixa o raciocínio mais rápido necessariamente: é mais lenta (Polaris, ~150 GB/s de
  banda) que a 3060 (~360 GB/s) e o `--split-mode layer` espera a placa mais lenta a cada camada.
  Ganho real é **capacidade (contexto/modelo)**, não velocidade.
- Sem ROCm (gfx803 foi abandonado); o único caminho no Ollama é Vulkan.

## 5. Como reproduzir (o que foi testado)
A configuração de contexto maior nas duas placas foi verificada no teste isolado, mas não foi
gravada como default do serviço (o `override.conf` atual ainda é só 3060, `OLLAMA_VULKAN` não
ligado). Para usar as duas no dia a dia, adicionar ao `override.conf`:
```ini
Environment="OLLAMA_VULKAN=1"
Environment="OLLAMA_CONTEXT_LENGTH=24576"
```
E reiniciar (`sudo systemctl restart ollama`). Verificar com `ollama ps` (CONTEXT) e
`nvidia-smi` + `mem_info_vram_used` da `card0` (RX 580). Se a 3060 for usada por outro app
(display, jogo), o Ollama soma só o que estiver livre.

## 6. Cuidados
- Não rodar duas instâncias do Ollama ao mesmo tempo (elas disputam VRAM/porta).
- A RX 580 está dirigindo um display (`card0-HDMI-A-2 connected`); parte da VRAM dela fica com o desktop.
- Modelos de raciocínio: dar orçamento de saída generoso (`output >= 2048`).

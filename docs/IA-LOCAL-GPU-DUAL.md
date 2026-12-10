# IA local: otimização na RTX 3060 e uso da RX 580

Data: 2026-12-09 · Máquina: Garuda Linux, kernel 7.3.6, Xeon E5-2698 v3 (16c/32t),
78 GiB RAM · GPUs: **NVIDIA RTX 3060 12 GB** (`nvidia`, `card1`) e
**AMD Radeon RX 580 2048SP 8 GB** (`amdgpu`/RADV, Polaris 20, `card0`).

Este documento registra (1) o que foi otimizado no backend local e o resultado medido,
(2) o que a RX 580 pode ou não fazer por este modelo, e (3) a configuração recomendada.

## 1. Estado do modelo local

Modelo: `Qwen3.5-9B-Uncensored` (GGUF Q4_K_M, arquitetura `qwen35`, 9.0B, 32 camadas,
GQA 16/4, contexto nativo 262144). Servido pelo Ollama (llama.cpp embutido).

Antes da otimização o modelo já rodava **100% na GPU** da RTX 3060 (~5.6 GB), contexto 8192.
O gargalo não era transferência CPU→GPU, e sim:

- contexto curto (8192);
- KV cache em f16 ocupando VRAM à toa;
- flash attention desligado;
- orçamento de saída curto: o modelo é de **raciocínio** e gasta centenas/milhares de
  tokens pensando antes de responder. Com `num_predict` baixo ele devolve vazio
  (`done_reason: length`) mesmo funcionando.

## 2. Otimização aplicada (RTX 3060)

### Serviço do Ollama
Arquivo: `/etc/systemd/system/ollama.service.d/override.conf`

```ini
[Service]
Environment="OLLAMA_FLASH_ATTENTION=1"
Environment="OLLAMA_KV_CACHE_TYPE=q8_0"
Environment="OLLAMA_CONTEXT_LENGTH=16384"
Environment="OLLAMA_NUM_PARALLEL=1"
Environment="OLLAMA_MAX_LOADED_MODELS=1"
Environment="OLLAMA_KEEP_ALIVE=30m"
```

Aplicado com:

```bash
sudo systemctl daemon-reload
sudo systemctl restart ollama
systemctl show ollama -p Environment   # confere as variáveis
```

| Variável | Efeito |
|---|---|
| `OLLAMA_FLASH_ATTENTION=1` | atenção mais rápida e com menos VRAM |
| `OLLAMA_KV_CACHE_TYPE=q8_0` | KV cache quantizado (libera VRAM para mais contexto) |
| `OLLAMA_CONTEXT_LENGTH=16384` | dobra o contexto padrão (era 8192) |
| `OLLAMA_NUM_PARALLEL=1` | uma requisição por vez (não divide a VRAM) |
| `OLLAMA_MAX_LOADED_MODELS=1` | não carrega dois modelos ao mesmo tempo |
| `OLLAMA_KEEP_ALIVE=30m` | mantém o modelo na VRAM entre uso |

### Variante do modelo
Criada **sem alterar o original** (o `:latest` continua intacto):

```bash
# Modelfile.qwen35-opt
FROM qwen35-uncensored:latest
PARAMETER num_ctx 16384
PARAMETER temperature 0.6
PARAMETER top_p 0.95
PARAMETER top_k 20
PARAMETER repeat_penalty 1.05

ollama create qwen35-uncensored-opt -f Modelfile.qwen35-opt
```

### Provider do Makai
`~/.config/makai/makai.json` (backup: `makai.json.bak-20261209-081941`):

```json
"local-ollama": {
  "npm": "@ai-sdk/openai-compatible",
  "name": "Ollama (local)",
  "options": { "baseURL": "http://127.0.0.1:11434/v1", "apiKey": "ollama" },
  "models": {
    "qwen35-uncensored:latest": {
      "name": "Qwen3.5-9B-Uncensored (local, ollama)",
      "tool_call": true,
      "reasoning": true,
      "limit": { "context": 4096, "output": 2048 }
    }
  }
}
```

> Ajuste: para raciocínio longo, prefira o modelo `-opt` e `output` >= 4096
> (o raciocínio consome tokens antes da resposta).

## 3. Resultado medido

Mesmo problema (trens a 60 e 90 km/h, 300 km de distância), mesmo modelo:

| | Original | Otimizado |
|---|---|---|
| Tokens de raciocínio | 3339 | 1840 |
| Tokens totais de saída | 1282 | 752 |
| Tempo de geração | 27,7 s | 20,0 s |
| VRAM em uso | 6,9 GB / 12 GB | 6,9 GB / 12 GB (100% GPU, ~5 GB livres) |
| Resposta | 2 horas | 2 horas |

Ganho: **~40% menos tokens e ~28% mais rápido**, mesmo acerto.

## 4. A RX 580 melhora o contexto dessa IA?

Resposta curta: **só marginalmente** para este modelo, e **não** pelo Ollama.
Resposta útil: **sim**, se for um segundo backend para outros modelos/cargas.

### Hardware (medido)
- RX 580 2048SP: **8192 MiB** de VRAM (`/sys/class/drm/card0/device/mem_info_vram_total`),
  GTT ~40 GiB, driver `amdgpu`, Vulkan RADV (POLARIS10).
- RTX 3060: 12288 MiB.
- **ROCm não está instalado** e a RX 580 (gfx803) está fora do suporte oficial do ROCm moderno.

### Por que não ajuda o Qwen3.5 no Ollama
- O modelo inteiro (5.6 GB) **já cabe** na RTX 3060. Splitar entre duas GPUs não aumenta
  capacidade se o modelo já cabe; tende a **piorar** a latência (comunicação entre GPUs a cada
  camada, e as duas placas têm velocidades diferentes).
- O Ollama usa CUDA na NVIDIA e ROCm na AMD; **sem ROCm**, a RX 580 não vira GPU de compute
  para ele. Em modo Vulkan, uma RX 580 Polaris é lenta em matmul de precisão FP16 (Polaris
  não tem bom desempenho de FP16 nativo; é forte em FP32).
- Contexto extra não é "de graça": aumentar `num_ctx` já é resolvido por KV quantizado na
  3060 (foi o que fizemos). A RX 580 não aumenta o contexto útil do mesmo modelo.

### Onde a RX 580 realmente pode ser útil
1. **Segundo backend Vulkan (llama.cpp Vulkan ou `ollama` com build Vulkan, se houver)** para
   rodar **outro modelo pequeno em paralelo** (ex.: embeddings, um modelo de 3–7B para
   tradução/resumo) enquanto a 3060 atende o Qwen3.5. Isso sim aumenta a capacidade total do
   sistema, mesmo que não "o contexto" do modelo principal.
2. **Offload de camadas / MoE**: para modelos **maiores que 12 GB** (ex.: um MoE de 30B+), a
   VRAM extra da RX 580 (8 GB) + RAM do sistema permite caber mais camadas na GPU. Nesse
   cenário a placa ajuda, mas o ganho depende do modelo e do suporte Vulkan multi-device.
3. **Display / desktop**: a RX 580 já está conduzindo uma saída (HDMI conectado), liberando a
   3060 (DisplayPort) para compute. Manter o display fora da 3060 é bom.
4. **Renderização/filtros** (Blender, jogos, vídeo) quando não for inferência.

### O que NÃO esperar
- Não espera ganho de velocidade no Qwen3.5 só por plugar a RX 580.
- Não espera que ela "aumente o contexto" do mesmo modelo no Ollama sem ROCm.
- Não misture as duas GPUs para o mesmo modelo pequeno: o custo de sincronização supera o ganho.

## 5. Configuração recomendada

- **Manter** o Qwen3.5 (e o `-opt`) 100% na RTX 3060 via Ollama.
- **Usar** a RX 580 como:
  - saída de vídeo do desktop (deixar a 3060 livre para compute), e/ou
  - segundo backend Vulkan para um modelo pequeno separado (embeddings/translate), se for montar.
- **Contexto**: usar `num_ctx 16384` com KV `q8_0`; se precisar de mais, monitorar a VRAM
  (`nvidia-smi`) e subir só enquanto houver folga (hoje ~5 GB livres).
- **Raciocínio**: usar o modelo `-opt` e orçamento de saída >= 4096.

## 6. Verificação (reproduzível)

```bash
# GPUs
lspci -nn | grep -iE 'vga|3d'
nvidia-smi --query-gpu=name,memory.total,memory.used --format=csv
cat /sys/class/drm/card0/device/mem_info_vram_total   # RX 580 (~8 GiB)

# Ollama
ollama ps                    # PROCESSOR deve mostrar 100% GPU e CONTEXT 16384
systemctl show ollama -p Environment

# teste de raciocínio (caminho do provider)
curl -s http://127.0.0.1:11434/v1/chat/completions -H 'Content-Type: application/json' \
  -d '{"model":"qwen35-uncensored-opt:latest","messages":[{"role":"user","content":"2+2?"}],"max_tokens":2048}'
```

## 7. Conflito de porta com o opencode2api e backend Vulkan (2026-12-09)

Sintoma: ao escolher a IA local em /modelos aparece o popup "carregando" que nao fecha,
e as vezes o opencode2api cai junto.

### Causa 1 - porta compartilhada
~/.config/makai/local-ai.json tinha "port": 8081, que e exatamente a porta da WebUI do
opencode2api (127.0.0.1:8081). O start() da IA local "desliga o motor anterior e sobe o
novo" (ver knowledge/ai-local-inference/interface-e-limites.md), entao ao selecionar o
modelo ele derrubava quem estava na 8081 - o 2api. Log do 2api:

    ERROR "graceful shutdown failed" component=server address=127.0.0.1:8081 context deadline exceeded

E o motor recusava subir:

    E srv start: couldn't bind HTTP server socket, hostname: 127.0.0.1, port: 8081

Portas do 2api que NAO devem ser usadas pela IA local: 8080 (API) e 8081 (WebUI).

### Causa 2 - binario do ollama sem Vulkan por padrao
O llama-server do ollama so lista GPUs quando o backend Vulkan e carregado
explicitamente. Sem isso --list-devices mostra (none) e "--device Vulkan0,Vulkan1"
falha com "invalid device: Vulkan0".

    $ /usr/lib/ollama/llama-server --list-devices        # (none)
    $ GGML_BACKEND_PATH=/usr/lib/ollama/vulkan/libggml-vulkan.so /usr/lib/ollama/llama-server --list-devices
    Available devices:
      Vulkan0: NVIDIA GeForce RTX 3060 (12534 MiB)
      Vulkan1: AMD Radeon RX 580 2048SP (RADV POLARIS10) (8192 MiB)

O systemd do ollama ja tem OLLAMA_VULKAN=1; ao subir o motor por fora e preciso passar
GGML_BACKEND_PATH (o .so, nao a pasta).

### Correcao aplicada
- local-ai.json: port 8081 -> 8082 (backup local-ai.json.bak-*).

### Verificacao (motor na 8082, 2 GPUs, sem raciocinio)

    content= 'oi'  reasoning= ''  finish= stop
    RTX 3060 ~7.2 GiB / 12 GiB ; RX 580 ~7.6 GiB / 8 GiB   (split em camadas 60/40)

Coexistencia correta: 8080 (2api API) - 8081 (2api WebUI) - 8082 (llama-server).

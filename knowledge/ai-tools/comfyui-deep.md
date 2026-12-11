## Objetivo
Documentar a arquitetura interna do ComfyUI (node-based inference engine) com base no código fonte real — execution engine, sistema de nós, modelo de execução, API server e caching.

## Conceitos-chave
- **Grafo dinâmico**: O prompt JSON vira um grafo topológico que pode expandir em runtime (subgraph expansion)
- **4 layers**: Frontend React → PromptServer (aiohttp) → Execution Engine → Core Library (comfy/)
- **Lazy evaluation**: Nós podem declarar inputs como opcionais via `check_lazy_status()` — execução só busca se necessário
- **Auto-detecção de modelos**: `model_detection.py` detecta SD1.x, SD2.x, SDXL, SD3, Flux, Stable Cascade, PixArt, etc. pelas chaves do state dict
- **3 APIs de nó**: v1 (legacy dict), v2 (indocumentada), v3 (`_ComfyNodeInternal` com thread safety)
- **Cache hierárquico**: `HierarchicalCache` com subcaches para subgraphs — evita re-executar nós não modificados

## Como funciona

### Arquitetura em Camadas
```
┌──────────────────────────────────────────────────────┐
│  Frontend React (statics) + WebSocket (aiohttp)      │
├──────────────────────────────────────────────────────┤
│  PromptServer (server.py)                             │
│  • aiohttp REST API + WebSocket                       │
│  • PromptQueue (heap prioritário + history)           │
│  • User/Model/CustomNode/Subgraph/NodeReplace managers│
├──────────────────────────────────────────────────────┤
│  Execution Engine (execution.py + comfy_execution/)   │
│  • DynamicPrompt: prompt + ephemeral nodes            │
│  • TopologicalSort: blockCount/blocking/strong_links  │
│  • Execute: cache check → input resolution → run      │
├──────────────────────────────────────────────────────┤
│  Core Library (comfy/)                                 │
│  • Model loading (sd.py, model_detection.py)          │
│  • Model architectures (model_base.py, supported_models.py)│
│  • Sampling (sample.py, samplers.py, k_diffusion/)   │
│  • Memory mgmt (model_management.py, memory_mgmt)     │
│  • CLIP, VAE, ControlNet, LoRA                        │
└──────────────────────────────────────────────────────┘
```

### Thread Model
- **Main thread**: asyncio event loop para HTTP/WS server
- **Worker thread**: `prompt_worker` (daemon) consome PromptQueue → executa `e.execute()`
- **Async nodes**: nós coroutine são agendados via `asyncio.create_task()`, execução marca como PENDING até completar

### Sistema de Nós (nodes.py, 2576 linhas)
```python
class MyNode:
    @classmethod
    def INPUT_TYPES(cls) -> InputTypeDict: ...
    RETURN_TYPES = ("MODEL", "CLIP", "VAE")
    FUNCTION = "my_function"
    CATEGORY = "model/loaders"
    OUTPUT_NODE = True  # nó terminal (ex: SaveImage)
```
Tipos: `IMAGE`, `LATENT`, `CONDITIONING`, `MODEL`, `CLIP`, `VAE`, `CONTROL_NET`, `STRING`, `INT`, `FLOAT`, `BOOLEAN`, `*` (ANY), `NUMBER` (FLOAT+INT)

Registro: `NODE_CLASS_MAPPINGS` (builtin), `comfy_extras/`, `comfy_api_nodes/`, `custom_nodes/` (com `NODE_CLASS_MAPPINGS` no `__init__.py`)

### Execution Engine (execution.py, 1404 linhas)
O coração do ComfyUI. Uma prompt JSON vira:
```json
{
  "node_id_1": { "class_type": "KSampler", "inputs": { "model": ["node_0", 0], "seed": 42 } }
}
```

**PromptQueue**: heap prioritário com `put(item)` / `get(timeout)` / `task_done()` / `interrupt()`

**Execution Loop** (`execute_async`):
```
1. DynamicPrompt(prompt) → wrapper com suporte a ephemeral nodes
2. Cache check → envia "execution_cached" para UI
3. ExecutionList = topological sort do grafo
4. Loop principal:
   stage_node_execution() → próximo nó pronto
   execute():
     ├─ Cache check → skip se cache hit
     ├─ get_input_data() → resolve links dos upstream caches
     ├─ class_def() → instancia nó (cached)
     ├─ get_output_data() → _async_map_node_over_list()
     │    └─ node.FUNCTION(**inputs)
     │       └─ KSampler → comfy.sample.sample(model, noise, steps, cfg, ...)
     └─ Cache result → return SUCCESS/PENDING/FAILURE
5. Output nodes: VAEDecode → SaveImage → envia "executed" via WS
```

**Subgraph Expansion**: Nós podem retornar `{"expand": new_graph, "result": ...}` — novos nós ganham IDs efêmeros no DynamicPrompt + subcache no HierarchicalCache.

**Caching**: 4 estratégias — `HierarchicalCache` (dump ASAP), `LRUCache` (N entries), `RAMPressureCache` (score por idade×ram), `NullCache`. Cache key por `CacheKeySetID` (node ID) ou `CacheKeySetInputSignature` (input signature recursiva).

### Model Loading Pipeline
```
CheckpointLoaderSimple
  └─ sd.load_checkpoint_guess_config(ckpt_path)
       ├─ load_torch_file(ckpt_path) → state_dict + metadata
       ├─ model_detection.unet_prefix_from_state_dict(sd)
       ├─ model_detection.model_config_from_unet(sd, prefix, metadata)
       │     └─ supported_models.py → match architecture
       ├─ model_config.get_model(sd, prefix) → instancia architecture
       ├─ model_patcher = ModelPatcher(model, load_device, offload_device)
       ├─ model.load_model_weights(sd, prefix)
       ├─ VAE extraction: model_config.process_vae_state_dict(sd)
       ├─ CLIP extraction: model_config.clip_target(sd) → CLIP()
       └─ Returns (model_patcher, clip, vae, clipvision)
```

Model architectures detectadas: SD1.x, SD2.x, SDXL, SD3, Flux, Stable Cascade, PixArt, Aura, Hydit, Hunyuan Video, Wan, Cosmos, Lumina, Lightricks, e mais.

### API Server
| Route | Handler |
|---|---|
| `POST /prompt` | Queue prompt |
| `POST /interrupt` | Interrompe execução |
| `GET /object_info` | NODE_CLASS_MAPPINGS completo |
| `GET /history` | Histórico de execuções |
| `WS /ws` | WebSocket: progresso, preview, executado |
| `GET /internal/*` | Endpoints internos (logs, paths, files) |

### Memory Management
- **Dynamic VRAM**: `comfy-aimdo` para offloading automático
- **RAM Pressure Cache**: evicção por scoring (old_workflow × ram_usage)
- **Model Management**: `load_models_gpu()`, `unload_all_models()`, `soft_empty_cache()`

## Ideias reutilizáveis para MakaiCode
- **Cache hierárquico**: Cada subgrafo tem seu próprio cache — mesma ideia do FBOProvider chain no motor, mas para execução de nós
- **TopologicalSort com strong_links**: Força re-execução de nós dependentes quando input lazy é resolvido — pattern útil para pipelines com dependências condicionais
- **DynamicPrompt + ephemeral nodes**: Grafo que cresce em runtime — pattern de expansão dinâmica, similar à factory registration do motor

## O que NÃO se aplica
- **React frontend**: ComfyUI emite WebSocket para frontend React, mas o motor MakaiCode não tem frontend web
- **Multi-model zoo**: ComfyUI suporta 15+ arquiteturas; o MakaiCode não precisa desse nível de generalização
- **Async I/O**: ComfyUI usa asyncio + aiohttp para servir API; o motor MakaiCode é single-thread síncrono

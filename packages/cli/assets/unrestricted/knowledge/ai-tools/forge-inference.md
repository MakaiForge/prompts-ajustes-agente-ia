## Objetivo
Documentar a arquitetura completa do Stable Diffusion WebUI Forge — pipeline de inferência, backend modular (backend/), sistema de patching, Forge Spaces, e diferenças com reForge.

## Conceitos-chave
- **Forge é um fork do A1111** que substituiu o backend monolithic por um modular (backend/) inspirado no ComfyUI
- **Pipeline de inferência**: UI (Gradio) → processing.py → sampler → CFGDenoiser → UNet → VAE decode
- **Model patching**: `ModelPatcher` + `UnetPatcher` aplicam LoRA, ControlNet, IP-Adapter sem modificar pesos originais
- **Forge Spaces**: Subprocessos que executam modelos HuggingFace arbitrários (Florence-2, Animagine XL, etc.)
- **GPU Weights slider**: Controle de quanta VRAM reservar para pesos vs computação
- **backend/attention.py**: Controle de atenção (basic, sub_quadratic, xformers, sdp, flash, sageattn)

## Como funciona

### Pipeline de Inferência (txt2img)
```
1. UI Gradio → txt2img.txt2img_function()
2. txt2img_create_processing() → StableDiffusionProcessingTxt2Img
3. scripts_txt2img.run(p) → extensões podem interceptar
4. processing.process_images(p)
   ├─ forge_model_reload() → carrega modelo se necessário
   ├─ p.init() → setup HR, prompts
   ├─ parse_extra_network_prompts() → LoRA, textual inversion
   ├─ extra_networks.activate() → ativa embeddings, hypernets
   ├─ forge_objects = forge_objects_after_applying_lora.shallow_copy()
   ├─ p.setup_conds() → prompt → conditioning via CLIP
   ├─ p.sample()
   │    └─ sampler.sample(p, x, cond, uncond)
   │         └─ CFGDenoiserKDiffusion (ForgeScheduleLinker)
   │              └─ sampling_function() em backend/sampling/
   │                   └─ KModel.apply_model()
   │                        ├─ predictor.calculate_input(sigma, x)
   │                        ├─ diffusion_model(xc, t, context, control, ...)
   │                        └─ predictor.calculate_denoised(sigma, output, x)
   ├─ decode_latent_batch() → VAE decoder
   └─ scripts.postprocess_image() → extensões
```

### Backend Modular (backend/)
```
backend/
├── loader.py                 forge_loader() — carrega QUALQUER modelo
├── memory_management.py      Gerenciamento de VRAM (inspirado ComfyUI)
├── attention.py              Controle de atenção (6 backends)
├── operations.py             Weight cast, manual_cast, forge ops
├── operations_bnb.py         bitsandbytes (NF4, FP4)
├── operations_gguf.py        GGUF quant operations
├── state_dict.py             Load/filter state dict
├── stream.py                 CUDA streams para async loading
├── args.py                   CLI args (fp8, fp16, attention mode, vram)
├── diffusion_engine/         Engines por arquitetura
│   ├── base.py               ForgeDiffusionEngine, ForgeObjects
│   ├── sd15.py, sd20.py      SD1.5, SD2.x
│   ├── sdxl.py               SDXL + Refiner
│   ├── sd35.py               SD3
│   └── flux.py               Flux + FluxSchnell
├── patcher/                  Sistema de patching
│   ├── base.py               ModelPatcher (loRA patches, model options)
│   ├── lora.py               LoraLoader, merge_lora_to_weight (DoRA)
│   ├── unet.py               UnetPatcher (ControlNet linked list)
│   ├── clip.py / vae.py      CLIP/VAE patcher
│   └── controlnet.py         ControlNet patcher
├── nn/                       Redes neurais integradas
│   ├── unet.py               IntegratedUNet2DConditionModel
│   ├── clip.py / vae.py      IntegratedCLIP/VAE
│   ├── t5.py                 IntegratedT5
│   └── flux.py               Flux-specific nn
├── modules/                  K-diffusion wrappers
│   ├── k_model.py            KModel (wrapper UNet)
│   ├── k_prediction.py       Predictors (eps, v, flux)
│   └── k_diffusion_extra.py  DDPM sampler extra
├── sampling/                 Função de amostragem
│   ├── sampling_function.py  sampling com suporte a area, mask, control
│   └── condition.py          Condition objects, compile_conditions
├── text_processing/          Processamento de texto
│   ├── classic_engine.py     CLIP L + CLIP G
│   ├── t5_engine.py          T5 (Flux)
│   ├── emphasis.py           (token), [token], {token}
│   └── textual_inversion.py  Embeddings customizados
└── huggingface/              HuggingFace guess module
```

### Model Loading (forge_loader)
```
forge_model_reload()
  → forge_loader(state_dict, additional_state_dicts)
    → hugginface_guess → detecta tipo (SD1.5/SDXL/Flux/SD3)
    → Carrega componentes HF: UNet, CLIP, VAE, tokenizer, scheduler
    → Instancia engine correspondente (StableDiffusion / StableDiffusionXL / Flux / etc.)
    → Cria ForgeObjects(unet, clip, vae, clipvision) com patchers
```
Formatos: `.ckpt`, `.safetensors`, `.gguf`

### Sampler System (19 samplers)
| Grupo | Samplers |
|---|---|
| K-Diffusion | DPM++ 2M, DPM++ SDE, DPM++ 2M SDE, Euler a, Euler, LMS, Heun, DPM2, Restart, etc. |
| Timesteps | (samplers compvis) |
| LCM | LCM dedicated samplers |
| Forge extra | DDPM |

### Forge Spaces
Subprocessos que executam modelos HuggingFace completos (não só difusão):
- `forge_space_animagine_xl` — Geração de arte anime
- `forge_space_florence2` — VQA/captioning
- `forge_space_ic_light` — Iluminação de imagem
- `forge_space_photomaker_v2` — Personalização facial
- `forge_space_birefnet` — Background removal
- `forge_space_geo_wizard` — Depth estimation
- `forge_space_illusion_diffusion` — Ilusão de ótica
- `forge_space_idm_vton` — Virtual try-on
- `forge_space_sapiens_normal` — Normal map estimation

### Diferenças Forge vs reForge
| Característica | Forge (esta instalação) | reForge |
|---|---|---|
| Backend core | `backend/` (próprio, modular) | `ldm_patched/` (fork ComfyUI) |
| Memory mgmt | `backend/memory_management.py` | `ldm_patched/modules/model_management.py` |
| Suporte GGUF | Sim (`operations_gguf.py`) | Não |
| Forge Spaces | Sim (9 espaços) | Não |
| Forge Canvas | Sim | Não |
| Samplers extras | DDPM | SMEA + mais upscalers |
| Patcher injection | `backend/patcher/` | `PatcherInjection` em ldm_patched |

### Instalação Atual (IAS Forge)
- **Modelo ativo**: `pornworksAnimeDesireNSFW_illustrious.safetensors` (SDXL)
- **VAE**: `sdxl_vae.safetensors`
- **GPU Weights**: ~1024 MB
- **Swap Method**: Queue (CPU)
- **Resolução padrão**: 896×1152, CFG 5, Euler a, 20 steps
- **Extensões**: adetailer, sd-dynamic-prompts, sd-webui-controlnet, sd-webui-lcm-sampler, sd-forge-couple

## Ideias reutilizáveis para MakaiCode
- **ForgeObjects + shallow_copy**: Copiar objetos de pipeline sem deep copy — pattern de performance para swaps rápidos de modelo
- **ModelPatcher**: Aplicar modificações (LoRA, ControlNet) sem alterar pesos base — mesma ideia do FBOProvider chain
- **CPU offloading com CUDA stream**: `backend/stream.py` — async model loading sem travar inferência

## O que NÃO se aplica
- **Gradio UI**: Forge usa Gradio para interface web; MakaiCode usa Electron
- **reForge**: É um fork separado com backend baseado em ComfyUI; não confundir
- **Training**: Forge é só inferência — não tem suporte a treino nativo (diferente de sd-scripts)

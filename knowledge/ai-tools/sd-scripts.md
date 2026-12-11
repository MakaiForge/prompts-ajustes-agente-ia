# sd-scripts — Scripts de Treinamento e Inferência SD

## Objetivo
Coleção de scripts de Python para treinar, fine-tune e gerar imagens com modelos Stable Diffusion (SD 1.5, SDXL, FLUX, AnimateDiff, Hunyuan) de forma programática, sem interface gráfica.

## Conceitos-chave
- flux_train.py: treina LoRAs/Networks com o modelo FLUX
- flux_minimal_inference.py: gera imagens com FLUX via script (sem UI)
- gen_img.py / gen_img_diffusers.py: geração text→imagem genérica com Diffusers
- hunyuan_image_minimal_inference.py: geração com modelo Hunyuan (Tencent)
- anima_train.py / anima_minimal_inference.py: treino e inferência para AnimateDiff
- inpainting_minimal_inference.py: geração com inpainting via script
- SDXL training: scripts para fine-tune de modelos SDXL
- LoRA training: treinamento de LoRAs com datasets pequenos
- Network training: treinamento de redes completas (não apenas LoRA)
- Caption files: arquivos `.txt` com descrições para cada imagem de treino
- Bucket reso: resolução em buckets para treino eficiente com múltiplos tamanhos
- CPU offloading: offload de blocos entre CPU e GPU para treino com pouca VRAM
- Multi GPU: suporte a treino distribuído com múltiplas GPUs

## Como funciona
1. Clone o repositório e instale dependências (`pip install -r requirements.txt`)
2. Prepara o dataset: imagens em pasta + arquivos `.txt` com captions (ou use WD14 tagger)
3. Configure o arquivo de configuração TOML com parâmetros de treino
4. Para treinar LoRA/Network: execute `python flux_train.py --config config.toml`
5. Para gerar imagens sem UI: execute `python gen_img.py --prompt "..." --output output.png`
6. Para FLUX minimal inference: configure checkpoint e text encoder, execute script
7. Para SDXL training: use `sdxl_train.py` com dataset de imagens com captions
8. Monitore o treino com logs de loss e samples salvos periodicamente
9. Use GPU offloading (`--cpu_offload`) se VRAM for insuficiente
10. Para multi-GPU: use `--multi_gpu` e distribuicao compatível (DeepSpeed ou torch DDP)

## Ideias reutilizáveis para MakaiCode
- Programmatic pipeline generation — MakaiCode pode ter scripts de geração de assets sem UI
- CPU/GPU offloading pattern — similar ao gerenciamento de memória do MakaiCode renderer
- Bucket resolution loading — conceito de carregar assets em resoluções diferentes conforme necessidade
- Caption file system — dataset de assets com metadados em arquivos de texto
- Network checkpoint saving — salvamento de checkpoint de estado similar ao MakaiCode
- Multi-GPU parallel rendering — conceito de paralelização no MakaiCode renderer

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode (compat/runtime/renderer/desktop)
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica à interface Electrão do MakaiCode Wallpaper Engine
- Não se aplica às ferramentas ComfyUI/Forge (são UI-based)
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)
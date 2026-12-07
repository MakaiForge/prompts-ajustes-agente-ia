## Objetivo
Documentar tutoriais e guias sobre Stable Diffusion WebUI (A1111/Forge) reunidos do BetterWaifu e outras fontes, para servir como referência técnica sobre como usar, estender e entender a plataforma de geração de imagens com IA.

## Conceitos-chave
- **BetterWaifu.com**: site com tutoriais detalhados em português sobre geração NSFW/Hentai com Stable Diffusion
- **Stable Diffusion WebUI Forge**: substituto moderno do Automatic1111, mais rápido e eficiente em VRAM
- **Stable Diffusion WebUI Automatic1111**: interface web clássica baseada em Gradio, ainda muito usada
- **Modelos Checkpoints**: arquivos .safetensors/.ckpt que contêm os pesos treinados do modelo
- **LoRAs**: Low-Rank Adaptations — pequenos arquivos que modificam o comportamento do modelo
- **Embeddings**: Textual Inversion — embeddings de texto que modificam a geração
- **VAE**: Variational Autoencoder — melhora a qualidade de cores e detalhes
- **ControlNet**: extensão para controle de pose, depth, canny, etc. durante a geração
- **Prompting**: estrutura do prompt positivo e negativo para controlar a saída do modelo
- **Sampler/Steps/CFG**: parâmetros fundamentais de geração (DPM++ 2M Karras, steps, CFG scale)
- **Pony Diffusion**: modelo especializado em anime/cosplay, excelente alternativa ao SD 1.5
- **Illustrious XL**: modelo focado em anime com melhor qualidade de detalhes

## Como funciona
### Pipeline de geração SD
1. **Prompt** → texto descrevendo a imagem desejada (positivo + negativo)
2. **Modelo** → checkpoint carregado no VRAM
3. **Latente** → ruído inicial no espaço latente
4. **Denoising** → modelo iterativamente remove ruído guiado pelo prompt (steps)
5. **Decoder** → VAE converte do espaço latente para pixels visíveis
6. **Output** → imagem gerada em resolução configurada

### Configurações fundamentais do A1111/Forge
| Parâmetro | Descrição | Valor Recomendado |
|---|---|---|
| Prompt | Descrição da imagem desejada | Detalhado, com palavras-chave em inglês |
| Negative Prompt | O que evitar (qualidade baixa, deformidades) | "worst quality, low quality, bad anatomy" |
| Steps | Número de passos de denoising | 20-30 (25 é o padrão) |
| Sampler | Algoritmo de amostragem | DPM++ 2M Karras |
| CFG Scale | Força do prompt vs aleatoriedade | 7 |
| Width/Height | Resolução da imagem | 512x768 (SD 1.5), 1024x1024 (SDXL) |
| Seed | Semente para reprodutibilidade | Aleatório ou fixo |
| Hires. Fix | Upscale + refine pós-geração | Latent (2x), 45 steps |

### Estrutura de pastas do sd-webui
```
stable-diffusion-webui/
├── models/
│   ├── Stable-diffusion/    # Checkpoints .safetensors/.ckpt
│   ├── VAE/                  # Arquivos VAE
│   ├── Lora/                 # LoRA files
│   ├── ControlNet/           # ControlNet modelos
│   ├── ESRGAN/               # Upscaler modelos
│   └── embeddings/           # Textual inverso embeddings
├── extensions/               # Plugins instalados
├── outputs/                  # Imagens geradas
├── webui-user.bat / .sh      # Script de inicialização
└── webui.py                  # Entrypoint principal
```

### Instalação (resumo)
1. Instalar Python 3.10.6 (64-bit) com "Add to PATH"
2. Instalar git
3. Clonar: `git clone https://github.com/AUTOMATIC1111/stable-diffusion-webui.git`
4. No Windows: duplo clique em `run.bat` (primeira execução instala dependências)
5. Verificar "Running on local URL: http://127.0.0.1:7860"
6. Colocar modelos em `models/Stable-diffusion/` e clicar refresh
7. Usar!

## Ideias reutilizáveis para MakaiCode
- **Prompt system**: MakaiCode pode adotar um sistema de prompts descritivos para parâmetros de renderização (similar ao prompt positivo/negativo do SD)
- **Checkpoint model loading**: o padrão de carregar modelos de diferentes fontes e switchar entre eles mapeia para o sistema de assets do MakaiCode (diferentes shaders/efeitos)
- **CFG Scale como parâmetro de renderização**: o conceito de "Class-Free Guidance" que balanceia prompt vs aleatoriedade pode inspirar parâmetros de controle criativo no MakaiCode
- **Hires Fix pipeline**: o conceito de gerar em baixa resolução e depois refinar em alta é aplicável a qualquer pipeline de render
- **LoRA como plugin**: LoRAs são pequenos arquivos que modificam comportamento — similar a como MakaiCode pode suportar plugins de efeitos
- **Extensions architecture**: o sistema de extensões do A1111 (como ControlNet, AnimateDiff) é um modelo de arquitetura extensível

## O que NÃO se aplica
- SD WebUI é Python/PyTorch — MakaiCode é Rust/wgpu
- Checkpoints e LoRAs são modelos de ML treinados — não portáveis para MakaiCode
- O pipeline de denoising diffusion é fundamentalmente diferente do pipeline de renderização do MakaiCode
- A interface Gradio é irrelevante para MakaiCode
- Conteúdo NSFW gerado é de responsabilidade do usuário; MakaiCode é ferramenta de renderização técnica

## Fontes de Conteúdo Estudadas
- BetterWaifu.com/blog — tutoriais detalhados em PT-BR sobre instalação e uso do sd-webui
- GitHub AUTOMATIC1111/stable-diffusion-webui — documentação oficial e README
- TechTactician.com — guia completo de configurações básicas do A1111
- LocalAIMaster.com — guia 2026 completo com extensões e troubleshooting
- DeepWiki (AUTOMATIC1111) — documentação da interface web e pipeline de geração

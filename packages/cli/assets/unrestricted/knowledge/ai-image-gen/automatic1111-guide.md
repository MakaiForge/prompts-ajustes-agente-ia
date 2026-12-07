# Guia Automatic1111 Stable Diffusion WebUI

## Objetivo
Fornecer um guia prático para gerar imagens NSFW/Hentai com o Automatic1111 Stable Diffusion WebUI (versão clássica), cobrindo instalação, configuração de modelo, uso de LoRAs, embeddings e prompting com exemplos de SD 1.5, Pony e ChilloutMix.

## Conceitos-chave
- Automatic1111 WebUI: interface clássica e mais usada para Stable Diffusion (atualizações diminuíram; Forge recomendado para novas instalações)
- Processo de instalação via git clone + webui.sh (Linux/Mac) ou run.bat (Windows)
- Dependências: Python 3.10.6 (não mais novo), git, NVIDIA CUDA ou ROCm/DirectML para AMD
- Checkpoint button: botão no topo do WebUI para alternar entre modelos instalados
- Update button: deve ser clicado após adicionar novos modelos para que o WebUI os reconheça
- LoRA syntax: `<lora:NOME_DO_LORA_SEM_EXTENSÃO:PESO>` onde peso 0-1
- Embedding syntax: mencionar o nome diretamente no prompt (positivo ou negativo)
- DPM++ 2M Karras: sampler recomendado para 80% das gerações SD 1.5
- ChilloutMix: modelo SD 1.5 especializado em imagens asiáticas, versátil e popular
- DarkSushiMix: modelo de anime SD 1.5 bom para Hentai
- Pony Realism: modelo Pony fine-tune focado em realismo sem pernas extras ou deformações

## Como funciona
1. Instale o AUTOMATIC1111 WebUI seguindo as instruções específicas do sistema operacional e GPU
2. Baixe o ChilloutMix checkpoint e coloque em `stable-diffusion-webui/models/Stable-diffusion/`
3. Baixe a LoRA breastInClass e coloque em `stable-diffusion-webui/models/Lora/`
4. Baixe o embedding EasyNegative e coloque em `stable-diffusion-webui/embeddings/`
5. Reinicie o WebUI (role até o rodapé, clique em "Recarregar UI")
6. No campo de prompt positivo, use o formato: `8k, foto RAW, qualidade mais alta, obra-prima... <lora:breastinclassBetter:0.2>`
7. No campo de prompt negativo: `easynegative, pinturas, esboços, (pior qualidade:2)...`
8. Configure: Height 768, Width 512 (retrato), Sampler DPM++ 2M Karras, CFG 7, Seed fixa para reprodutibilidade
9. Pressione a seta azul abaixo do botão "Gerar" para usar o metadata block de preenchimento automático
10. Clique no dado ao lado da seed para alternar para aleatório (-1)
11. Use o botão de seta azul para gerar variações com a mesma seed mas prompt aleatório

## Ideias reutilizáveis para MakaiCode
- Metadata block para configuração serializada: o formato que permite copiar/colar um bloco de texto e auto-preencher configurações pode ser adaptado para presets de renderização do MakaiCode
- Seed como parâmetro de reprodutibilidade: conceito de fixar seed para resultados consistentes aplicável em testes de output visual
- Weight parameter em tags de LoRA (0-1) como padrão de controle de intensidade de efeitos no pipeline de renderização do MakaiCode
- Negative prompt como mecanismo de filtragem de qualidade de output
- Aba de seleção de checkpoints com botão de atualização como pattern de gestão de assets do MakaiCode
- Aprendizado de que DPM++ 2M Karras funciona para 80% dos casos — concepto de sampler padrão no MakaiCode para default rendering path
- Variações com seed aleatória como método de gerar múltiplas opções a partir da mesma configuração — útil para preview de outputs no MakaiCode

## O que NÃO se aplica
- Não se aplica à implementação do renderer wgpu do MakaiCode
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à arquitetura de módulos do MakaiCode (compat/runtime/renderer/desktop)
- Não se aplica ao desktop integration (EWMH, layer-shell)
- Não se aplica ao pipeline de efeitos ou particle systems do MakaiCode
- Não se aplica à conversão de texturas .tex
- Não se aplica ao treinamento de modelos ou fine-tuning
- Não se aplica ao Stable Diffusion WebUI Forge (este guia foca na versão A1111 clássica)
- Não se aplica à implementação de geração de imagens no MakaiCode — este é um guia de uso de ferramentas externas
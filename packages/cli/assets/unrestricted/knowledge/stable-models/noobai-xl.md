# NoobAI XL (NAI-XL) V-Pred v10

## Objetivo
O modelo anime SDXL mais poderoso para NSFW em 2026, fine-tuned de Illustrious XL com dataset Danbooru+e621 de 13 milhões de imagens. Usa V-Prediction para qualidade superior e CFG extremamente baixo (3.5).

## Conceitos-chave
- Base: Illustrious XL
- V-Prediction (v-pred) — otimização mais estável que Epsilon prediction
- 13M training images — Danbooru + e621 complete dataset
- Strongest tag vocabulary — entende mais tags que qualquer outro modelo anime SDXL
- Best NSFW capability — conhecimento explícito refinado pelo dataset e621
- Low CFG 3.5 — tuned para v-pred, diferente do padrão SDXL (CFG 5-8)
- Euler A sampler RECOMENDADO — não funciona bem com Karras samplers para v-pred
- Artist style flexibility — melhor que qualquer modelo em reproduzir estilos de artistas específicos
- 304K downloads, 6.7M gerações no Civitai
- Licença: FAIPL 1.0-SD
- V10 = versão mais recente com melhorias
- EPS e V-Pred variants disponíveis
- LoRA compatible com todo ecossistema Illustrious/Pony

## Como funciona
1. Baixe o checkpoint (NoobAI-XL V-Pred-1.0-Version)
2. Coloque em `models/checkpoints/` do ComfyUI ou Forge
3. Importante: use apenas **Euler A** sampler (outros samplers não funcionam bem com v-pred)
4. Steps 28-35
5. CFG scale: **3.5** (não use CFG alto — v-pred precisa de CFG baixo)
6. Resolução: 768×1344, 832×1216, 896×1152, 1024×1024
7. Quality prefix: `masterpiece, best quality, newest, absurdres, highres, safe,`
8. Negative prompt: `nsfw, worst quality, old, early, low quality, lowres, signature, username, logo, bad hands, mutated hands, mammal, anthro, furry, ambiguous form, feral, semi-anthro`
9. Caption format: `<1girl/1boy/1other/...>, <character>, <series>, <artists>, <special tags>, <general tags>, <other tags>`
10. Para NSFW: adicione tags explícitas diretamente no prompt
11. Pair with anime-specific LoRAs at 0.7-0.9 strength

## Ideias reutilizáveis para MakaiCode
- V-Prediction as quality engine — engine de qualidade avançado no MakaiCode
- 13M training dataset as massive asset library — biblioteca massiva de assets no MakaiCode
- Tag vocabulary optimization como DSL enriquecida — DSL de configuração rica no MakaiCode
- Low CFG as precision mode — modo de alta precisão no MakaiCode renderer
- Euler-exclusive sampler as constraint de qualidade — restrição de qualidade para máxima fidelidade
- Artist style separation como modularidade de estilo no MakaiCode
- EPS vs V-Pred as quality/tempo tradeoff — similar a configurações de qualidade no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao compilador de shaders
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine
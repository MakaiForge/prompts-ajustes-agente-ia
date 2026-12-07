# WAI Illustrious SDXL v17

## Objetivo
O modelo anime SDXL mais bem avaliado no Civitai, desenvolvido por WAI0731. Focado em NSFW anime com 5058 personagens pré-incluídos, aplicativo de seleção de personagem embutido, e excelente qualidade de personagem.

## Conceitos-chave
- #1 rated anime checkpoint on Civitai
- Developer: WAI0731 (hobby project, updates slow)
- 54.6M generations, 28.2K likes, 33K followers
- Character Select SAA — app com 5058 personagens pré-incluídos
- NSFW focused — treinado para anime NSFW de alta qualidade
- Supports pony LoRAs — compatível com LoRAs do ecossistema Pony
- Built-in character prompt generator (V8+)
- 4 safety rating tags: general, sensitive, nsfw, explicit
- VAE already integrated — não precisa de VAE externa
- Recommended settings: Steps 15-30, CFG 5-7, Euler a
- Hires: 1.5x up, R-ESRGAN 4x+ Anime6B, denoise 0.35-0.5
- Resolution: 1024×1344 exemplo, use >1024×1024 para original dimensions
- Positive: `masterpiece, best quality, amazing quality, newest`
- Negative: `bad quality, worst quality, worst detail, sketch, censor`
- V7: color balance fixed, background relevance improved, smoother coloring
- V7 also improved Hires fix for limbs (arms, legs, hands/feet auto-correct)
- Add `(aged up:1.0-2.0)` ou `(mature female:1.0-2.0)` para ajustar idade
- License: CDLA Permissive 2.0
- Works with both Forge and ComfyUI

## Como funciona
1. Baixe o checkpoint do HuggingFace ou Civitai (6.95 GB xet compressed)
2. Coloque em `models/checkpoints/` do ComfyUI ou Forge
3. Carregue o checkpoint no workflow ou na interface
4. Use prompts simples ou use o character select app:
   - Character Select SAA: 5058 personagens com prompts pré-configurados
   - Plugin para WebUI gera combinações de personagem + ação automaticamente
5. Settings: Steps 15-30, CFG 5-7, Sampler Euler a
6. Hires Fix: 1.5x, R-ESRGAN 4x+ Anime6B, denoise 0.35-0.5
7. Para conteúdo NSFW: adicione "nsfw" ao prompt positivo
8. Para idade diferente: adicione `(aged up:1.0–2.0)` ou `(mature female:1.0–2.0)`
9. LoRAs Pony compatíveis: use `<lora:xxxxx:1>` no prompt
10. Safety filter: adicione "nsfw" ao negative prompt para filtrar conteúdo inapropriado

## Ideias reutilizáveis para MakaiCode
- Character Select as asset library — biblioteca de assets com 5058 personagens no MakaiCode
- Character prompt generator as auto-config — geração automática de config no MakaiCode
- NSFW quality ratings (general/sensitive/nsfw/explicit) — system de categorização de conteúdo no MakaiCode
- Hires limb auto-fix as post-process correction — correção automática pós-render no MakaiCode
- 5058 characters as large preset database — database enorme de presets no MakaiCode
- Age slider `(aged up:1.0-2.0)` como parâmetro de config no MakaiCode
- Safety rating tags como filter de conteúdo no MakaiCode
- CDLA Permissive 2.0 license — licença permissiva para uso no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao compilador de shaders
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine (a menos que para integração com Forge)
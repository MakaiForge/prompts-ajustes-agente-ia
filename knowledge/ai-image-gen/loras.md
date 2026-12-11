# LoRAs NSFW para Stable Diffusion

## Objetivo
Servir como referência completa sobre LoRAs (Low-Rank Adaptations) para Stable Diffusion, explicando o que são, como funcionam, como instalar e catalogando as melhores LoRAs NSFW disponíveis para melhorar resultados de geração de imagens.

## Conceitos-chave
- LoRA (Low-Rank Adaptation): modelo menor treinado em um assunto específico (estilo de arte, filtro estético, personagem, tipo de corpo, ato sexual) que se combina com um checkpoint base
- LoRAs são mais rápidas de treinar que modelos completos e têm arquivos de 100-200 MB
- Múltiplas LoRAs podem ser usadas no mesmo prompt simultaneamente — Pony funciona especialmente bem com várias LoRAs
- Sintaxe de ativação: `<lora:NOME_DO_LORA_SEM_EXTENSÃO:PESO>` onde peso é 0-1 (0.5 é padrão, 0.2-0.3 é sutil, 0.8+ é forte)
- Aba LoRA no WebUI: lista todas as LoRAs instaladas; clicar adiciona automaticamente a sintaxe ao prompt
- Embeddings diferem de LoRAs: embeddings são mais leves e atuam como conceitos no prompt negativo (ex: EasyNegative)
- Categorias de LoRAs: estilo de arte/estética, tipo de pessoa, ato sexual, assunto específico
- Korean Doll Likeness: LoRA clássica para rostos asiáticos realistas, compatível com vários modelos
- CuteGirlMix4: treinada em influenciadoras chinesas do TikTok, dá estilo jovem/fashion
- BreastInClass Better Bodies: melhora proporções corporais em imagens geradas (tipo corpo mais atraente)
- Ahego Rolling Eyes: expressão facial japonesa (olhos revirados/língua para fora) durante sexo

## Como funciona
1. Baixe o arquivo `.safetensor` da LoRA no Civitai
2. Coloque-o na pasta `stable-diffusion-webui/models/Lora/`
3. No WebUI, clique na aba "LoRA" abaixo do campo de prompt negativo
4. Clique na LoRA desejada — a sintaxe `<lora:nome:1.0>` é adicionada automaticamente ao prompt
5. Ajuste o peso (0-1) modificando o número na sintaxe (ex: `<lora:nome:0.5>` para efeito mais sutil)
6. LoRAs podem ser combinadas — adicione mais de uma sintaxe no mesmo prompt
7. Na geração, o WebUI aplica as LoRAs em conjunto com o checkpoint base para refinar o resultado
8. Recarregue a UI após adicionar novas LoRAs (role até o rodapé e clique em "Recarregar UI")

## Ideias reutilizáveis para MakaiCode
- Weight parameter (0-1) como padrão de intensidade de efeitos — aplicável ao controle de intensidade de passes de efeito no pipeline do MakaiCode
- Combinação de múltiplos módulos (LoRAs) no mesmo prompt como pattern de composição de efeitos em camadas no renderer
- Aba de seleção visual com auto-síntese de sintaxe como pattern de UI para configuração de módulos no MakaiCode
- Categorização de LoRAs por tipo (estilo, pessoa, ato) adaptável como sistema de categorização de efeitos/shaders no MakaiCode
- Compatibilidade condicional (algumas LoRAs só funcionam com certos modelos) como verificação de compatibilidade de módulos no pipeline do MakaiCode
- Instalação em pasta específica (`models/Lora/`) como padrão de gestão de assets do MakaiCode

## O que NÃO se aplica
- Não se aplica à implementação do renderer wgpu do MakaiCode
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à arquitetura de módulos do MakaiCode (compat/runtime/renderer/desktop)
- Não se aplica ao desktop integration (EWMH, layer-shell)
- Não se aplica ao pipeline de efeitos ou particle systems do MakaiCode
- Não se aplica à conversão de texturas .tex
- Não se aplica ao treinamento de LoRAs — é um guia de uso de LoRAs existentes, não de criação
- Não se aplica à configuração do MakaiCode Wallpaper Engine
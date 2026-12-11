# Como Gerar Múltiplos Personagens na Mesma Imagem

## Objetivo
Técnicas e prompts para gerar cenas com múltiplos personagens anime em uma única imagem usando Stable Diffusion, Pony e SDXL, incluindo problemas comuns e soluções.

## Conceitos-chave
- Multi-character prompt: prompt que descreve múltiplas personagens com suas características individuais
- Character separation: usar separadores (espaços, vírgulas, parênteses) para diferenciar personagens
- Pose composition: organização dos personagens na imagem (facing each other, side by side, foreground/background)
- Interaction prompt: prompt que descreve como os personagens interagem (hugging, fighting, talking)
- Negative prompt para multi: excluir fusão de personagens, olhos compartilhados, corpos misturados
- Composition terms: palavras que guiam a disposição (foreground, background, left, right, center)
- SD 1.5 vs SDXL: SDXL lida melhor com múltiplos personagens que SD 1.5
- ControlNet com múltiplos: usar ControlNet separado para cada personagem para manter consistência de pose
- Reference images: usar imagens de referência para cada personagem mantendo consistência
- Character tags: tags que definem cada personagem de forma única para evitar confusão do modelo
- Depth of field: termos como bokeh e depth of field ajudam a separar personagens em camadas
- Token limit: muitos personagens = muitos tokens = diluição da atenção — limitar a 2-3 personagens por prompt

## Como funciona
1. Defina os personagens com características únicas (tipo de cabelo, cor de olhos, roupa)
2. Descreva a composição da cena: quem está onde, em que posição
3. Adicione termos de composição: `foreground character, background character` ou `left, right, center`
4. Use interaction prompt para descrever como interagem
5. Adicione negative prompts para evitar fusão: `fused characters, shared eyes, merged bodies, copy-paste`
6. Use tags de profundidade para criar camadas: `depth of field, bokeh`
7. Para mais controle: use ControlNet com imagens de referência para cada personagem
8. SDXL recomendado para cenas multi-personagem devido a melhor compositional understanding
9. Comece com 2 personagens, aumente conforme a qualidade melhora
10. Iter no prompt — ajuste separadores e composition terms até os personagens serem reconhecidos separadamente
11. Se os personagens se fundem, adicione mais negative prompts e reduza a complexidade

## Ideias reutilizáveis para MakaiCode
- Composition terms as scene graph nodes — organização espacial de elementos como scene graph no MakaiCode renderer
- Depth of field as layering — paralelo a layers no MakaiCode rendering pipeline (foreground, midground, background)
- Reference images per character as texture references — similar a textura de referência para cada layer/object no MakaiCode
- Interaction prompt as relationship between objects — similar a interactions entre objects na scene graph
- Token limit as max object count — similar a limite de objetos renderizáveis no MakaiCode por frame
- Composition as layout config — layout de cena como configuração de renderização

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao training de modelos de IA
- Não se aplica à conversão de texturas .tex
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)
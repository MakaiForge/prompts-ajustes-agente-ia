## Objetivo
Documentar o wd14-tagger, o plugin de tagging de imagens do Stable Diffusion WebUI, para entender como interrogacao automatica de imagens funciona e como tags podem ser geradas e utilizadas no pipeline de assets do MakaiCode.

## Conceitos-chave
- **WD14 Tagger**: modelo ViT (Vision Transformer) treinado para gerar tags no formato booru a partir de imagens
- **Interrogation**: processo de analisar uma imagem e gerar descrições textuais/tags automaticamente
- **DeepDanbooru**: modelo de tagging focado em anime/illustration, predecessor do WD14
- **Booru tags**: tags no formato usado em sites como Danbooru (tag:rating:cosplayer, artist:...)
- **ViT (Vision Transformer)**: arquitetura de ML baseada em transformers para visão computacional
- **Checkpoint**: modelo treinado baixável (.pt/.safetensors) que é carregado pelo tagger

## Como funciona
1. Usuario seleciona uma imagem na interface do A1111
2. WD14 Tagger carrega o modelo ViT (default: wd-v1-4-vit-tagger do HuggingFace)
3. A imagem é preprocessada (resize, normalize)
4. O ViT processa a imagem e gera logits para cada tag do vocabulario
5. Tags acima de um threshold de confiança são retornadas
6. Tags são formatadas em formato booru e podem ser aplicadas como prompt

**Arquitetura**:
| Arquivo | Função |
|---|---|
| `scripts/tagger.py` | Script principal do A1111 que registra o plugin |
| `tagger/model.py` | Modelo WD14 ViT |
| `tagger/tag.py` | Lógica de geração de tags |

**Modelos suportados**:
- WD14 ViT tagger (default)
- DeepDanbooru models (v3, v4, e621)
- Modelos customizados de booru-style tagging

## Ideias reutilizáveis para MakaiCode
- **Auto-tagging de assets**: o padrão de ViT-based tagging pode ser adaptado para classificar assets do MakaiCode (texturas, modelos, efeitos)
- **Booru format**: formato de tags pode ser usado para descrever assets do MakaiCode em metadados
- **Interrogation pipeline**: o fluxo de imagem → modelo → tags é um padrão aplicável a qualquer pipeline de assets
- **Confidence threshold**: conceito de threshold de confiança para decidir quando uma tag é válida pode ser aplicado a filtros de qualidade de assets

## O que NÃO se aplica
- ViT model é PyTorch — não portável diretamente para Rust/wgpu
- O pipeline de geração de tags é para imagens SD, não para renderização MakaiCode
- DeepDanbooru é específico para estilo anime — MakaiCode não precisa disso para assets gerais
- A1111 UI é irrelevante para MakaiCode
- O checkpoint é um modelo de ML pesado — MakaiCode não carrega modelos de ML


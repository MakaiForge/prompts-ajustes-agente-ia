## Objetivo
Documentar o multidiffusion-upscaler, o plugin de upscaling tiled diffusion para Stable Diffusion WebUI, para entender como renderizacao em tiles funciona e como pode inspirar o MakaiCode.

## Conceitos-chave
- **Tiled diffusion**: divide a imagem em tiles sobrepostos, processa cada tile, e faz blending das bordas
- **Upscaling**: aumentar a resolucao de uma imagem mantendo ou melhorando detalhes
- **Overlap**: area de sobreposicao entre tiles para garantir transicoes suaves
- **Noise inversion**: tecnica que inverte o processo de difusao para melhorar a qualidade do upscaling
- **Tile methods**: diferentes metodos de particionamento (random, grid, seam, etc.)
- **Memory management**: tiles permitem processar imagens grandes sem OOM (out of memory)

## Como funciona
1. Imagem de entrada e resolucao alvo são definidos
2. Imagem eh dividida em tiles com overlap
3. Cada tile eh processado pelo modelo de difusao separadamente
4. Tiles com overlap sao blended nas bordas usando feathering ou average
5. Resultado final e composto a partir de todos os tiles processados

**Arquitetura de arquivos principais**:
| Arquivo | Funcao |
|---|---|
| `scripts/tilediffusion.py` | Script principal — classe Script com process(), postprocess() |
| `scripts/tileglobal.py` | Funcoes globais de gerenciamento de tiles e cache |
| `tile_methods/` | Diferentes algoritmos de particionamento (grid, random, seam) |
| `tile_utils/` | Utilidades de tile processing (blending, overlap) |

**Features**:
- Multi-directional tiling (horizontal, vertical, both)
- Noise inversion for better quality
- Cache system to avoid redundant processing
- Support for multiple tile methods (grid, random, seamless)
- Integration with A1111 upscaling scripts

## Ideias reutilizáveis para MakaiCode
- **Tiled rendering**: dividir frames grandes em tiles com overlap é diretamente aplicável ao MakaiCode (wallpapers em 4K/8K)
- **Overlap blending**: o padrão de blending com overlap é aplicável a qualquer pipeline de renderização de grandes resoluções
- **Noise inversion for quality**: conceito de refinamento iterativo pode ser aplicado a passes de pós-processamento do MakaiCode
- **Memory management**: tiles evitam OOM — relevante para GPUs com VRAM limitada no MakaiCode
- **Cache system**: caching de tiles processados é aplicável a frames repetidos em wallpapers animados

## O que NÃO se aplica
- Tile methods são para upscaling de imagens estáticas, não para renderização de wallpapers animados
- Noise inversion é técnica de ML PyTorch — não portável para wgpu diretamente
- O plugin é específico para A1111 Gradio UI
- O cache de tiles é para geração única, não para loop de renderização em tempo real

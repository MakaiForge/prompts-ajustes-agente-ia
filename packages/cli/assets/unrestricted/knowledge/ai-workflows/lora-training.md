# LoRA Training Workflow

## Objetivo
Guia passo-a-passo para treinar LoRAs de personagens usando Kohya_ss / sd-scripts, desde a preparação do dataset até a geração de resultados consistentes com o modelo treinado.

## Conceitos-chave
- LoRA (Low-Rank Adaptation): arquivo pequeno que modifica um checkpoint existente sem substituí-lo
- Kohya_ss / sd-scripts: ferramenta de treino com interface gráfica e scripts CLI
- Dataset: 20-100 imagens de alta qualidade da personagem em diferentes ângulos e poses
- Captioning: descrição textual de cada imagem (BLIP para realismo, WD14 para anime)
- Repeat count: número de ciclos de treino por imagem (definido pelo nome da pasta ou config)
- Network Rank/Dimension: capacidade do LoRA (256 para style, 128 para character)
- Steps to convergence: SD 1.5 precisa de 1500-3000 steps, SDXL mais, FLUX mais ainda
- Overfitting check: se o resultado fica pixelado, o LoRA está treinado demais — voltar ao epoch anterior
- BF16 vs FP16: BF16 treina mais rápido mas requer GPU 30XX/40XX
- VAE baked in: alguns checkpoints já têm VAE integrada, não precisa carregar separada

## Como funciona
1. Coleta de imagens: 20-100 fotos de alta qualidade da personagem, retratos variados sem mãos estranhas
2. Preparação do dataset:
   - Crie estrutura `img/REPEATS_TRIGGER_CLASS/`
   - Cada imagem com nome que indique a classe
   - Repetições controladas pelo nome da pasta
3. Captioning automático:
   - Use BLIP para imagens realistas
   - Use WD14 tagger para anime
   - Adicione trigger word manualmente se necessário
4. Instale Kohya_ss:
   ```
   git clone https://github.com/kohya-ss/sd-scripts
   cd sd-scripts
   ./setup.sh
   ```
5. Configure o treinamento:
   - Aba LoRA (não Dreambooth)
   - Selecione pasta de imagens e saída
   - Nome do modelo de saída
   - Epochs: comece com 6
   - Network Rank: 128 para character, 256 para style
   - Learning rate: 1e-4 para SD 1.5, 5e-5 para SDXL, 3e-5 para FLUX
6. Inicie o treino e monitore samples a cada 100-400 steps
7. Avalie o resultado:
   - Se pixelado/argiloso: overtraining — use o epoch anterior
   - Se não parece a personagem: undertraining — adicione mais epochs
8. Use o LoRA resultante combinando com checkpoint base via `<lora:nome:peso>`
9. Teste em diferentes cenários e poses para verificar consistência
10. Ajuste o peso (0.5-1.0) conforme a força desejada

## Ideias reutilizáveis para MakaiCode
- Training as configuration pipeline — processo de treino como pipeline no MakaiCode
- Dataset preparation as asset preparation — coleta → processamento → output similar ao MakaiCode
- Repeat count as scheduling mechanism — como scheduling de passos no MakaiCode renderer
- Overcheck/undercheck as quality validation — verificação de qualidade no pipeline do MakaiCode
- Network rank/capacity as quality control — controle de capacidade similar a LOD no MakaiCode
- BF16 vs FP16 trade-off como qualidade/tempo tradeoff no MakaiCode
- Trigger word as asset ID — identificador único do asset no MakaiCode

## O que NÃO se aplica ao MakaiCode Wallpaper Engine
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode (compat/runtime/renderer/desktop)
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine
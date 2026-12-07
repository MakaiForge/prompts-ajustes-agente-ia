## Objetivo
Entender a arquitetura técnica do ReActor (sd-webui-reactor-sfw), o plugin de face-swap do Stable Diffusion WebUI, para aplicar padrões similares no MakaiCode.

## Conceitos-chave
- **FaceSwap**: troca de rostos entre imagem fonte e imagem destino durante ou após a geração
- **InsightFace**: biblioteca Python de reconhecimento facial (detecção, alinhamento, embedding)
- **Face model**: modelo neural treinado que codifica um rosto num vetor embedding
- **Face mask**: região de blending onde o rosto swap é aplicado (evita artifacts nas bordas)
- **SFW filter**: detector de nudez integrado que bloqueia conteúdo NSFW (threshold 0.965)
- **Blend faces**: combinação de múltiplos rostos fonte num modelo híbrido (mean, median, mode)
- **Face detection threshold**: parâmetro de sensibilidade (0.1-1.0, default 0.5) para detectar quantos rostos
- **X/Y/Z axes**: script system permite variar parâmetros (face model, restorer weight, mask correction) em grid search
- **DESCOBERTA — `face_index` ordena por X**: em `reactor_swapper.py`, o ReActor faz `sorted(face, key=lambda x: x.bbox[0])[face_index]` antes de trocar. Ou seja, o índice se refere à ordem dos rostos pelo eixo X (esquerda→direita), NÃO à posição topo/baixo. Para layout horizontal (lado a lado) o índice é confiável (0=esq, 1=dir); para layout vertical (cima/baixo) é instável — use recorte-região (aplicar o swap no recorte e colar de volta). Ver `sd-webui/dupla-cfg-regional-reactor.md`.
- **API HTTP**: `reactor_api.py` expõe `POST /reactor/image` com `source_image`, `target_image`, `source_faces_index=[0]`, `face_index=[n]`, `model`, `face_restorer`, `restorer_visibility`, `codeformer_weight`, `device` — chamável programaticamente fora da UI.

## Como funciona
Fluxo do face-swap:
1. **Detecção**: InsightFace detecta rostos na imagem fonte e na imagem destino
2. **Alinhamento**: rosto fonte é alinhado e redimensionado para encaixar no rosto destino
3. **Embedding**: both faces são codificadas como embeddings pelo InsightFace recognition model
4. **Blending**: o embedding fonte é blending com o embedding destino (ou com um blended face model)
5. **Máscara**: uma máscara é aplicada para suavizar a transição entre o rosto original e o swapped
6. **Reconstrução**: rosto é reconstruído com código de restauração face (CodeFormer ou GFPGAN opcional)
7. **Composição**: rosto swapped é composto de volta na imagem destino

**Arquitetura de arquivos**:
| Arquivo | Função |
|---|---|
| `scripts/reactor_sfw.py` | SFW filter — detecta nudez na imagem fonte com threshold 0.965 |
| `scripts/reactor_swapper.py` | Lógica principal de face swap (detectar, alinhar, blend, compor) |
| `scripts/reactor_faceswap.py` | Código legado de face swap (descontinuado em SFW) |
| `scripts/reactor_helpers.py` | Utils: device detection, face model loading, image hashing, face hash MD5 |
| `scripts/reactor_mask.py` | Gera e aplica máscaras de face para blending suave |
| `scripts/reactor_globals.py` | Configuração global (caminhos, defaults) |
| `scripts/reactor_api.py` | API externa para chamada programática |
| `scripts/reactor_version.py` | Version info |
| `reactor_ui/reactor_main_ui.py` | Interface Gradio principal (tabs: swap, tools) |
| `reactor_ui/reactor_detection_ui.py` | UI para configurar detection (threshold, max faces) |
| `reactor_ui/reactor_settings_ui.py` | Interface para configurações de restorer/mask |
| `reactor_ui/reactor_tools_ui.py` | Tools tab (face model build, face model blend) |
| `reactor_ui/reactor_upscale_ui.py` | Opções de upscale durante swap |
| `reactor_ui/__init__.py` | barrel |
| `reactor_modules/reactor_mask.py` | módulo de máscara separado |

### SFW / NSFW Detection
- Usa `transformers.pipeline("image-classification")` model para detectar nudez
- `SCORE = 0.965` — scores acima disso são bloqueados
- `check_nsfwdet_model()` verifica se modelo de detecção está instalado
- `nsfw_image()` retorna True se imagem for NSFW (bloqueado)

## Ideias reutilizáveis para MakaiCode
- **Face detection pipeline**: InsightFace pode ser integrado ao MakaiCode para detecção facial em tempo real (webcam/face tracking)
- **Face mask blending**: o padrão de máscara com feathering é aplicável a qualquer pipeline de composição de imagens
- **SFW filter concept**: um filtro de conteúdo similar pode ser implementado no MakaiCode para moderação de assets
- **Blend models**: ideia de combinar múltiplos rostos fonte num modelo híbrido pode ser aplicada a blending de texturas/patterns
- **X/Y/Z Script system**: sistema de grid search de parâmetros pode ser aplicado para testes automatizados no MakaiCode

## O que NÃO se aplica
- InsightFace é PyTorch-based — MakaiCode é Rust/wgpu, não é diretamente portável
- O pipeline de face-detection/embedding é para geração de imagens, não para renderização de wallpapers
- CodeFormer/GFPGAN face restoration não é relevante para pipeline C++ do MakaiCode
- A1111 Gradio UI é irrelevante para MakaiCode
- O SFW filter usa um modelo de classificação de imagem PyTorch — aplicável ao MakaiCode só como conceito, não como implementação

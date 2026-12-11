## Objetivo
Documentar o sd-webui-openpose-editor, plugin de edição de pose para Stable Diffusion WebUI, para entender como edicao de esqueletos de pose funciona e como pode ser relevante para o MakaiCode.

## Conceitos-chave
- **OpenPose**: modelo de estimativa de pose corporal que detecta articulações keypoints
- **Pose editor**: interface visual para editar/mover keypoints de pose antes da geracao
- **Hand keypoints**: detecção de 21 pontos para cada mão
- **Body keypoints**: detecção de 18 pontos principais do corpo (pescoço, ombros, cotovelos, joelhos, etc.)
- **Face keypoints**: 68 pontos de landmark facial
- **Output format**: JSON com coordenadas x,y de cada keypoint
- **pose_hand_fixed.json**: arquivo de correção de hand pose

## Como funciona
1. Usuario carrega imagem de referencia ou usa a webcam
2. OpenPose detecta os keypoints do corpo, maos e face
3. Interface exibe o esqueleto sobre a imagem
4. Usuario pode arrastar keypoints para ajustar a pose
5. Pose editada é convertida para o formato de controle (como no ControlNet)
6. Modelo usa a pose ajustada como condicao para geracao de nova imagem

**Arquitetura de arquivos**:
| Arquivo | Funcao |
|---|---|
| `scripts/openpose_editor.py` | Script principal que integra com A1111 |
| `src/` | Código TypeScript do editor web (React/Vite) |
| `public/` | Assets web estáticos |
| `process_keypoints.py` | Processamento de keypoints extraídos |
| `pose_hand_fixed.json` | correcoes predefinidas para hand pose |
| `output_pose.json` | exemplo de arquivo de pose editada |

## Ideias reutilizáveis para MakaiCode
- **Skeleton-based control**: keypoints de pose podem controlar personagens/objetos gerados pelo MakaiCode
- **Pose as data**: formato JSON de keypoints é um formato de dados neutro que pode ser integrado ao pipeline do MakaiCode
- **Editable control**: ideia de UI interativa para editar parâmetros de renderização (pose, posição, escala) é aplicável a makaicode
- **Multi-keypoint system**: corpo, mãos e face como sistemas de controle separados pode inspirar controles modulares no MakaiCode

## O que NÃO se aplica
- OpenPose é PyTorch — MakaiCode é Rust/wgpu
- O editor web usa React/Vite — MakaiCode não usa esta stack
- A editor é para geração de imagens SD, não para renderização em tempo real
- O formato de keypoints é específico da arquitetura de controle do SD

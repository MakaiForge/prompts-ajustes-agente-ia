---
name: vtuber-avatar
description: Use when creating or converting a VTuber avatar on Linux — taking a VRChat/VRM/base model, adjusting it in Blender, exporting a valid VRM, and driving it with face/hand tracking (SnekStudio, VLiva, OpenSeeFace, MediaPipe, VMC/OSC). Covers license checks, the Blender workflow, and debugging tracking.
---

# VTuber Avatar (Linux, nativo)

Guia de processo (GUI + shell), não tool pura. As tools nativas de inspeção/validação estão documentadas em
`docs/agents/VTUBER-AVATAR.md` (`vrm-info`, `vrm-validate`, `mesh-info`, `blendshape-map`, `bvh-info`, `osc-decode`, `glb-info`).

## Quando usar
- Usuário quer virar VTuber no Linux com avatar 3D (VRM) ou 2D (Live2D/Inochi).
- Usuário quer pegar um avatar/base existente, ajustar no Blender e animar com tracking.
- Usuário quer depurar tracking (blendshapes errados, OSC não chega).

## Regra de licença (primeiro passo, sempre)
1. Rode `vrm-info` no avatar e leia `meta`: `avatarPermission`, `commercialUsage`, `modification`, `creditNotation`.
2. VRChat: o ToS e muitos criadores proíbem portar o avatar para fora. Se não for seu ou a licença não permitir,
   use uma base livre (VRoid Studio, manequim do Blender, VRM pública) e peça ao usuário para confirmar.
3. Não redistribua modelos de terceiros.

## Pipeline Linux nativo
```
avatar/base → VRM → Blender (VRM Add-on) → app VTuber (SnekStudio/VLiva) ← tracking (OpenSeeFace/MediaPipe) → VMC(OSC)
```

### 0. Ambiente
```bash
# Blender (nativo)
flatpak install -y flathub org.blender.Blender   # ou pacote da distro
# app VTuber 3D (VRM, rosto+mãos)
flatpak install -y flathub com.snekstudio.Snekstudio
# app VTuber 2D
# VLiva (github.com/TamKungZ/VLiva) ou Inochi Session (inochi2d.com)
# tracking
# OpenSeeFace (emilianavt/OpenSeeFace) ou MediaPipe (pip install mediapipe opencv-python)
```
Verifique antes: `which blender; flatpak list`. Se faltar, instale e reporte.

### 1. Obter/converter o avatar para VRM
- Se já é `.vrm` (VRoid, base livre): pule para o Blender.
- Se é avatar do VRChat (Unity): exporte no Unity com `VRM Converter for VRChat`/`SoulFlame VRM Exporter`.
  Isso roda no Windows (ou Unity no Linux). Documente como processo; não é tool.
- Confira com `glb-info` e `vrm-info` logo após ter o arquivo.

### 2. Ajustes no Blender
1. Instale o add-on **VRM Add-on for Blender** (saturday06/VRM-Addon-for-Blender) e **CATS** se for de VRChat.
2. `File → Import → VRM (.vrm)`.
3. Corrija a hierarquia humanoid (VRM add-on: painel VRM → Humanoid, clique em "check/fix").
4. Expressões: mapeie blendshapes para os presets (`expressions`) — boca A/I/U/E/O, blink, happy/angry/sad.
   Use `blendshape-map` para entender o alvo de cada preset.
5. Spring bones (cabelo/roupa): configure no painel VRM → Spring Bone.
6. Materiais: lilToon/poiyomi → MToon (ou bake). Escala/orientação: confira com `mesh-info`.
7. `File → Export → VRM`.

### 3. Validar o export
```
vrm-validate path=avatar.vrm
```
Se `valid:false`: corrija `missingBones`/`issues` no Blender e reexporte. O app VTuber só aceita humanoid completo.

### 4. Rodar o app VTuber
- **SnekStudio** (3D, VRM, rosto+mãos MediaPipe): abra, importe o `.vrm`, ative webcam tracking.
- **VLiva / Inochi Session** (2D): importe o modelo Live2D/Inochi.

### 5. Tracking e expressões
- Rosto: OpenSeeFace (`facetracker.py`) ou MediaPipe FaceLandmarker.
- Mãos: MediaPipe Hands (SnekStudio já integra).
- Mapeamento: `blendshape-map action=map source=arkit names=[...]` para ver qual preset VRM cada blendshape alimenta.
- Se o app usa VMC/OSC, o tracker envia UDP (`127.0.0.1:39539` etc.).

### 6. Depurar tracking
```bash
# capturar o tráfego OSC e converter para hex
sudo tcpdump -i lo -nn udp port 39539 -X -c 5   # ou um receptor OSC que logue hex
```
Depois: `osc-decode hex="..." ` → confira endereço (`/avatar/parameters/...`) e argumentos.

## Checklist de verificação
- [ ] licença permite uso/modificação
- [ ] `glb-info` ok e `vrm-info` mostra os bones/expressões esperados
- [ ] `vrm-validate` → valid:true
- [ ] app VTuber carrega o avatar e o tracking move boca/olhos/mãos
- [ ] (se VMC) `osc-decode` confirma os pacotes

## Limites
- Não executo GUI nem capturo webcam; oriento e rodo comandos via shell.
- Conversão Unity é processo externo; posso documentar, não embutir.
- Não baixo modelos de terceiros sem licença clara.

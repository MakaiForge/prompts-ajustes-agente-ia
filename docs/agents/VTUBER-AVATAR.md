# VTuber / Avatar 3D (tools nativas)

Pipeline de referência no Linux (nativo, sem Windows/Wine):
`avatar → VRM (Unity) → Blender (VRM Add-on) → app VTuber (SnekStudio/VLiva) ← tracking (OpenSeeFace/MediaPipe) → VMC (OSC)`.

## Ferramentas e regras
Cada linha: uso · quando parar · fallback · limite.

- **glb-info** (`path`): inspeciona o container GLB.
  - Use antes de qualquer coisa ao receber um `.vrm/.glb`: confirma que é GLB válido e lista contagens.
  - Pare se `ok:false` (arquivo não é GLB ou não existe) → verifique o caminho.
  - Fallback: `archive list` para ver se está dentro de um zip; `vrm-info` para detalhes VRM.
  - Limite: só lê o JSON/chunks; NÃO decodifica geometria nem texturas.

- **vrm-info** (`path`): metadados VRM 0.x/1.0 (meta, bones, expressões, spring bones, lookAt).
  - Use para checar licença/uso autorizado (`meta`) e o que o avatar já tem antes de editar.
  - Pare se `ok:false` ("nao e VRM").
  - Fallback: `glb-info` (extensionsUsed mostra se é VRM).
  - Limite: leitura de metadados; NÃO edita nem reexporta.

- **vrm-validate** (`path`): valida VRM 1.0 (schema estrutural + bones humanoid obrigatórios).
  - Use APÓS exportar do Blender para saber se o app VTuber vai aceitar.
  - Pare e corrija o modelo se `valid:false` (lista `missingBones`/`issues`).
  - Fallback: `vrm-info` para inspeção crua se a validação não fizer sentido.
  - Limite: VRM 1.0 detalhado; 0.x só reporta que é 0.x.

- **mesh-info** (`path`): OBJ/PLY ascii/STL ascii-binário (vértices, faces, normais, UVs, bounds).
  - Use ao trazer malha base (ex.: manequim gratuito) para o Blender: confere tamanho/orientação.
  - Pare se `ok:false` (extensão não suportada/formato inválido).
  - Fallback: `shell` com `head` do arquivo para ver o cabeçalho.
  - Limite: só ASCII para PLY; STL binário lê contagem, não decodifica triângulos.

- **bvh-info** (`path`): captura de movimento BVH (juntas, canais, frames, fps, duração).
  - Use ao pegar dados de movimento (ex.: mocap) para saber se serve antes de importar.
  - Pare se `ok:false` (arquivo inexistente/vazio).
  - Fallback: `read` das primeiras linhas (HIERARCHY/MOTION).
  - Limite: lê o cabeçalho e metadados, NÃO reproduz a animação.

- **blendshape-map** (`action`, `source`, `names`): ARKit/MediaPipe → presets VRM (com pesos).
  - Use ao configurar tracking: decide quais expressões VRM cada blendshape alimenta.
  - Pare se nomes caem em `unmapped` → mapeie manualmente no app.
  - Fallback: `toVrm` para ver os alvos disponíveis.
  - Limite: tabela curada; não é o conjunto completo de 52 ARKit (cobre os relevantes para boca/olhos/brows).

- **osc-decode** (`hex`): decodifica OSC/VMC de um hexdump.
  - Use para depurar tracking (OpenSeeFace/VMC) que chega via UDP: capte o pacote e cole o hex.
  - Pare se `ok:false` (hex inválido).
  - Fallback: `shell` com `xxd` para inspecionar os bytes crus.
  - Limite: decodifica; não escuta a rede (isso é skill via shell, não tool pura).

## O que NÃO vira tool (e por quê)
- Rodar Blender, abrir app VTuber, capturar webcam: efeitos colaterais, GUI e hardware → **skill/subagente** que chama `shell`.
- Baixar modelos/assets: `shell`/`webfetch` (respeitando licença).
- Conversão Unity VRChat→VRM: precisa do Unity; documentado como processo, não tool.

## Skill de processo
- `~/.config/opencode/skills/vtuber-avatar/SKILL.md`: guia passo a passo (ambiente, Blender, validação, tracking, debug).
  Carregada quando o usuário quer criar/converter VTuber ou depurar tracking.

## Licença (regra)
Antes de converter/usar um avatar: leia `vrm-info` `meta` (avatarPermission, commercialUsage, modification,
creditNotation). Não redistribua modelos de terceiros. Para VTuber de live, use avatar próprio ou um com
licença que permita uso/modificação.

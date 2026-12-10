# Formats propriétaires du client Grand Fantasia (X-Legend) — GF 7.6.1

Engine: Gamebryo / NetImmerse DX9 (Emergent Game Technologies), strings "Gamebryo File Format, Version 20.3.1.0".
Modèles NIF: Version 20.2.0.8 (0x14020008 = 335675400). Animações KF: 20.2.0.8 e 20.3.0.9.
PyFFI (nif.xml oficial) lê os NIF do cliente sem erro, incluindo NiPSys* (partículas), NiTriStrips, NiBillboardNode.

## SMP2.0 (map/model, map/sknodemap)  [script: scripts/smp_fsm.py]
LE:
  u16 len + "SMP2.0"
  u16 len + nome ("S040.smp")
  u32 zero
  u16 width
  u16 height
  u16 0x1000 (const)
  u16 kind
  width*height bytes  (grid; 0x55 = material padrão)
Validação: len(d) - header == width*height.

## FSM (map/model/Sxxx)  [script: scripts/smp_fsm.py]
  "FSM " + "V20090320", zeros até 0x54
  u32 chunk_count @0x54 (=2)
  2 x { tag[4]; u32 len; len bytes }   -> 1o chunk "HM0 " = heightmap
  u32 record_count
  record_count x registro de tamanho fixo (ex.: S001 = 9 x 29.476 bytes)
Cada registro = tabela de camadas de material (par `sand-01.dds` + `AlphaMap0-0.bmp`)
+ props/entidades posicionados no mapa (coordenadas float: 155.8, 402.4, 8.2 ...).
Validado em S001 (933.572 B) e S002 (2.083.796 B).

## XMF (ex.: cltax.xmf)
Arquivo de índices/offsets (u32 pares offset/tamanho). Sem cabeçalho mágico; interpretar caso a caso.

## Outros
DDS: texturas (55.189 arquivos). FXO: shaders compilados. BSG: ? (a investigar).

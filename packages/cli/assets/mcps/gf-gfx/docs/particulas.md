# Relatório de partículas (Grand Fantasia / Gamebryo)

## Evidência (estática)
- EXE contém sistema NiPSys completo (strings): NiParticleSystem, NiPSysMeshEmitter, NiPSysRotateParticlesCtlr,
  NiPSysPlanarCollider, NiPSysBoxEmitter, NiPSysCylinderEmitter, NiPSysSphereEmitter, NiPSysArrayEmitter,
  NiPSysTrailEmitter, NiPSysSpawnModifier, NiPSysGrowFadeModifier, NiPSysAgeDeathModifier,
  NiPSysPositionModifier, NiPSysBoundUpdateModifier, NiPSysColorModifier, NiPSysGravityModifier, etc.
- Engine: Gamebryo / NiDX9 2.3.0.5 (confirmado por strings de versão no EXE).

## Amostra real (PyFFI / nif.xml)
Arquivo: effect/model/S00011.nif (NIF 20.2.0.8, 129 blocos)
Blocos NiPSys:
- NiPSysEmitterCtlr: 1
- NiPSysUpdateCtlr: 1
- NiPSysData: 1
- NiPSysAgeDeathModifier: 1
- NiPSysBoxEmitter: 1
- NiPSysSpawnModifier: 1
- NiPSysGrowFadeModifier: 1
- NiPSysPositionModifier: 1
- NiPSysBoundUpdateModifier: 1
Outros blocos relevantes: NiBillboardNode (7), NiTextureTransformController (11), NiAlphaProperty,
NiTexturingProperty, NiMaterialProperty, NiFloatInterpolator/Data (animação).

## Implicação para remaster
- Partículas são nativas Gamebryo (NiPSys). Edição/inspeção via NifSkope/PyFFI.
- Não converter para formato estranho; preservar hierarquia de nós e controladores.
- Troca segura: texturas DDS referenciadas (manter tamanho/formato compatível) e ajuste de parâmetros
  em cópia de trabalho, validando carregamento no cliente.

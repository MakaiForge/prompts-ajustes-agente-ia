# Grand Fantasia Graphics Analyzer — Relatório (GF 7.6.1 / cliente X-Legend)

Projeto de laboratório independente. Análise ESTÁTICA; nenhum arquivo original do cliente é modificado.
Cópias de trabalho e saídas em <gf-gfx-lab>/{scripts,reports,out}.

## 1. Inventário do cliente
- 13,92 GB, 73.215 arquivos.
- Extensões principais: dds 55.189; nif 10.075; kf 1.703; kfm 1.667; wav 2.449; ini 923; smp 217; fsm 120.
- Maiores diretórios: char 4,07G; map 2,94G; ride 2,59G; UI 1,0G.
- Script reproduzível: scripts/inventory.py -> reports/inventory.json.

## 2. Engine e identidade técnica
- Engine: Gamebryo / NetImmerse DX9 (Emergent Game Technologies).
  Evidência: "Gamebryo File Format, Version 20.3.1.0"; "NiMain/NiAnimation/NiParticle/NiDX9 Gamebryo Version 2.3.0.5".
- Executável: GrandFantasia.exe PE32 i386, subsistema GUI, 5 seções (Detect It Easy: MSVC 2005, linker 8.00.50727).
- DLLs: ALAudio.dll, DINPUT8, WINMM, makai.dll (DLL custom do cliente).
- Partículas nativas: NiPSys* (box emitter, spawn/grow-fade/position/bound-update modifiers, age-death) + NiParticleSystem/NiParticles.

## 3. Formatos (evidência)
- NIF: versão 20.2.0.8 (0x14020008). Amostra 40 char/model: 39/40 lidos por PyFFI (nif.xml oficial); 1 falha de parse "array too long" em NiTexturingProperty (caso de compatibilidade a tratar).
- KF: 20.2.0.8 e 20.3.0.9 (ex.: char/animation/B_ride.kf ver 335740937, 1.780 blocos, NiBSplineCompTransformInterpolator).
- KFM: "Gamebryo KFM File Version 2.2.0.0b" (sequencer).
- DDS: 55.189 texturas (ver assets-modificaveis.md).
- SMP2.0 (mapa/terreno): grid largura x altura bytes. Parser scripts/smp_fsm.py. Amostra 60/217: 60 ok, 0 mismatch (fórmula exata).
- FSM (mapa): "FSM V20090320" + chunk "HM0 " (heightmap) + 9 registros fixos com camadas de material (.dds + AlphaMap*.bmp) e props (coordenadas float). Parser validado S001/S002.
- FXO: shader compilado (DX). BSG: container "BSGBLIB" (2 arquivos não vazios). XMF: índice offset/tamanho.

## 4. Viewer protótipo (reproduzível)
- scripts/nif_view.py: extrai NiTriBasedGeom (v/vn/vt/f) + nomes de textura -> OBJ. PyFFI + nif.xml.
  - char/model/B1001.nif -> 54 verts, 52 tris, B1001H01.dds.
  - effect/model/M906hw_fx.nif -> 998 verts, 1.360 tris, M906hw01/02/51/52/53.dds.
  - effect/model/M906_fx.nif -> 455 verts, 628 tris, M90601.dds.
- scripts/gallery.py: out/gallery.html (3 cards). out/obj/*.obj gerados.

## 5. Ferramentas integradas / instaladas
- PyFFI + nif.xml (niftools): leitura/validação NIF/KF. OK.
- NifSkope / apitrace / renderdoc: fontes clonadas em <gf-gfx-lab>/tools (build não concluído aqui).
- Detect-It-Easy (horsicq/DIE-engine): compilado (diec 4.1.0) em <gf-gfx-lab>/out/die/src/console/diec; identifica GrandFantasia.exe (PE32, MSVC 2005). DB em tools/Detect-It-Easy/db.
- port-tools MCP (fork): packages/cli/assets/mcps/port-tools (AnyPS5 relinker + PSXRecomp emitters + runtime); registrado em mcp-index.json (assets + runtime/makai_coder) e no knowledge.
- Noesis: não está no GitHub; baixar no navegador do operador em richwhitehouse.com (pendente).

## 6. Inventário de modificáveis
- reports/assets-modificaveis.md: DDS/WAV/INI/XML = substituição segura (com cuidado de formato/codificação); NIF/KF/KFM = via PyFFI/NifSkope; SMP/FSM/XMF = só via parser próprio.

## 7. Limitações desta rodada (honesto)
- Lotes completos (10k NIF / 55k DDS / 217 SMP) não concluíram por I/O no disco externo (processos longos, CPU alta, sem saída por horas) — amostras validadas no lugar.
- Render real do viewer (captura de tela) não executado: precisa viewer GUI (NifSkope/Blender) ou OpenGL no host.
- DIE foi compilado; NifSkope/apitrace/renderdoc ficaram em fonte (sem build nesta rodada).
- Formatos BSG/XMF só identificados (assinatura/estrutura inicial), não totalmente decodificados.

## 8. Próximos passos
1. Decodificar BSG/XMF e completar SMP/FSM (layout completo de registros).
2. Rodar lote NIF completo em disco local (cópia) e isolar os arquivos com "array too long".
3. Construir galeria com thumbnails (NifSkope/Blender headless) e viewer web (three.js) a partir dos OBJ.
4. Empacotar ferramenta "gf-gfx" como MCP nativo (scripts + parsers) no fork.
5. Baixar Noesis (operador) e validar importação de NIF/DDS do GF.

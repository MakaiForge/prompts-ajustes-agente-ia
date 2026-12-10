# 193 — GF Graphics Analyzer (gf-gfx) integrado no fork

Data: 2026-12-09
Status: integrado + testado (parcial em deep-scan NIF; retomável)

## Objetivo
Integrar ao Makai (fork, para todos usuários) um analisador gráfico do cliente Grand Fantasia (Gamebryo/NetImmerse) — inventário, parsing de formatos, validação em lote resiliente e export de geometria — read-only, sem tocar no cliente original.

## Cliente analisado (read-only)
- Cliente GF (exemplo validado): 13,92 GB, 73.215 arquivos. Inventário gerado por `gf_gfx_inventory` (ver `docs/` no asset).
- Engine: Gamebryo/NetImmerse DX9 (strings EXE; DIE `diec` 4.1.0 identificou PE32 i386 GUI, MSVC 2005/linker 8.00.50727; imports makai.dll/ALAudio.dll/DINPUT8/WINMM). NIF 20.2.0.8, KF 20.2.0.8/20.3.0.9, KFM 2.2.0.0b. Partículas nativas NiPSys*.

## O que foi criado (código nativo/ferramentas)

### MCP `gf-gfx` (stdio/bun) — distribuído no fork
Caminho: `packages/cli/assets/mcps/gf-gfx/` (rastreado; exceção no `.gitignore`).
- `gf-gfx-mcp.ts` + `server.json` + `README.md`
- Scripts (`scripts/`): `gf_scan.py` (scan header-only resiliente, JSONL incremental, checkpoint retomável, nunca para em erro), `smp_fsm.py` (SMP2.0/FSM V20090320+variante MapEditor), `inventory.py`, `nif_view.py` (NIF->OBJ+texturas via PyFFI), `nif_batch_check.py` (deep-parse PyFFI em lote, checkpoint, registra falhas e continua), `bsg_parse.py` (container BSG/BSGBLIB defensivo), `probe_bsg_xmf.py` (BSG/XMF header), `selftest.py` (smoke JSON-RPC), `gallery.py`, `smoke.py`.
- Docs (`docs/`): RELATORIO, formatos-gf, particulas, assets-modificaveis, validacao-completa, ferramentas-status.

Tools MCP (9): `gf_gfx_inventory`, `gf_gfx_scan`, `gf_gfx_smp_info`, `gf_gfx_fsm_info`, `gf_gfx_nif_info`, `gf_gfx_nif_export_obj`, `gf_gfx_nif_deep_batch`, `gf_gfx_probe_container`, `gf_gfx_bsg_info`.

### Registro/integração (3 catálogos + knowledge)
- `packages/cli/assets/opencode-defaults/mcp-index.json` (+gf-gfx, +port-tools)
- `runtime/config/makai/mcp-index.json` (+gf-gfx, +port-tools)
- `runtime/config/makai_coder/mcp-index.json` (+gf-gfx)
- Knowledge/selector (distribuído + runtime): `packages/cli/assets/unrestricted/knowledge/{selector.md,INDEX.md,protocols/mcp-contextual.md}` e `runtime/config/makai_coder/knowledge/{selector.md,INDEX.md,protocols/mcp-contextual.md}` (rota gf-gfx).
- `packages/cli/assets/mcps/port-tools/server.json` + `README.md` (port-tools). `port-tools-mcp.ts` ajustado para retornar `isError` em exit!=0.

### Build/infra
- `.gitignore`: exceção para rastrear `packages/cli/assets/mcps/gf-gfx/**` e server/README do port-tools (binários/`__pycache__` continuam ignorados).
- `packages/cli/bunfig.toml`: `pathIgnorePatterns=["**/assets/**"]` para a suíte não coletar fixtures MCP.

## Testes executados (evidência)

### Smoke MCP gf-gfx (JSON-RPC, passa)
Comando: `GF_GFX_PYFFI=<dir-do-pyffi> python3 packages/cli/assets/mcps/gf-gfx/scripts/selftest.py "<GF_CLIENT_ROOT>"`
Resultado: **SUMMARY fails=0** (9 PASS): initialize+tools/list(9), smp_info(S040.smp), fsm_info(S001.fsm), scan, probe_xmf(cltax.xmf), bsg_info(UD112.bsg), nif_info(B1001.nif), nif_deep_batch(limit=3, fail=0), nif_export_obj(B1001.obj 54v/52t).

### Testes extras (passa)
- `gf_gfx_scan` modo dds (UI, limit 20): 20 linhas OK.
- `gf_gfx_scan` modo nif-header (char/model, limit 10): 10/10, versão 20.2.0.8.
- `gf_gfx_inventory` escreve JSON (S040): ok.
- `gf_gfx_bsg_info` em BSG real não-vazio (UD112.bsg, 34 chunks) + BSG vazio (não crasha, ok=false).
- `gf_gfx_nif_deep_batch` em NIF ruim conhecido (`B1013crown.nif`, `array too long 4294901760`): falha registrada, **não crasha**, summary fail=1.
- `port-tools` tools/list OK; `port_relink` em `/bin/ls` retorna `isError=true exit=2` (sem silêncio).

### Validação de formatos (scan completo, header-only, JSONL+checkpoint)
Fonte: `packages/cli/assets/mcps/gf-gfx/docs/validacao-completa.md` (cópia também no lab local de validação).
- SMP: **217/217 ok** (fórmula `resto == w*h`).
- FSM: **120/120 ok** (113 `FSM V20090320` HM0, 7 variante `Exported Using MapEditor...` com HM0).
- DDS: **55493/55493 ok** (DXT5 26537, uncompressed 19029, DXT1 8647, DXT3 1280).
- NIF/KF/KFM: **13517/13517 ok** (nif 10147, kf 1703, kfm 1667; versões 20.2.0.8=9942,2.2.0.0b=1667,20.3.0.9=1309,20.1.0.3=449,None=134,10.2.0.0=8,20.0.0.4=6,20.3.1.2=1).

### Deep PyFFI NIF (retomável, em andamento)
- Amostra inicial: 40 char/model => 39 ok / 1 falha `ValueError: array too long (4294901760)` em NiTexturingProperty.
- Lote completo (background, retomável): `/tmp/makai/nif-deep-all.jsonl` + checkpoint `/tmp/makai/nif-deep-all.ck`, PID ativo no momento do doc: `ok=9887 fail=208 total=10095` (último `map/model/object/UE303-2.nif`), erros = ValueError(202, maioria `array too long`) + error(6). **Não para em erro; retoma por checkpoint.**

### Build/typecheck/suite
- `python3 -m py_compile` em todos scripts gf-gfx: OK.
- JSON válido: 3 mcp-index + 2 server.json.
- `bunx tsc --noEmit -p packages/cli/tsconfig.json`: exit 0.
- Suíte CLI: `402 pass / 47 fail / 0 refs assets/mcps` (falhas ambientais/timeouts/updater-network pré-existentes; fix aplicado: `bunfig.toml` ignora `**/assets/**`).

## Ferramentas externas (status honesto)
- **PyFFI** (nif.xml): fonte local (clone PyFFI com nif.xml) — usado pelos deep/export via `GF_GFX_PYFFI`. Funciona.
- **Detect-It-Easy (diec 4.1.0)**: compilado localmente (CMake). Usado para identificar EXE.
- **apitrace**: compilado localmente (`apitrace`, `gltrim`, `eglretrace`, `glretrace`, wrappers) — build interrompido manualmente após alvos principais; binários presentes.
- **Noesis** (richwhitehouse): baixado `noesisv4474.zip` e extraído localmente (inclui `plugins/python/fmt_gamebryo_nif.py`). **Não embutido no fork** (binário Windows/redistribuição incerta; uso manual).
- **NifSkope / RenderDoc**: fonte clonada em lab; **não compilados/embutidos**.
- **Blender**: não instalado no host (não usado).

## Limites conhecidos (honestos, não bloqueiam o MCP)
- BSG/XMF: parser **heurístico/defensivo** (chunks BLIB/strings/offsets confirmados em BSG real; semântica completa de campos ainda por mapear). XMF probe por header/u32.
- Deep NIF: lote completo ainda rodando (retomável); falhas conhecidas `array too long` NiTexturingProperty e alguns NIF inválidos — registradas, não interrompem.
- Viewer: export OBJ+texturas (não viewer 3D GUI embutido). Noesis/NifSkope para inspeção visual manual.
- apitrace requer sessão GL do cliente para captura (não executado aqui).

## Como reproduzir
```bash
# selftest MCP (sem cliente GF = só init/list)
GF_GFX_PYFFI=<dir-do-pyffi> python3 packages/cli/assets/mcps/gf-gfx/scripts/selftest.py "<GF_CLIENT_ROOT>"
# scan resiliente
python3 packages/cli/assets/mcps/gf-gfx/scripts/gf_scan.py --root "<GF_CLIENT_ROOT>" --ext .smp .fsm --out /tmp/smpfsm.jsonl
# deep NIF retomável
GF_GFX_PYFFI=<dir-do-pyffi> python3 packages/cli/assets/mcps/gf-gfx/scripts/nif_batch_check.py --pattern "<GF_CLIENT_ROOT>/**/*.nif" --out /tmp/nif.jsonl --checkpoint /tmp/nif.ck --progress-every 500
```

## Próximos passos (para chegar a 100%)
1. Deixar deep-scan NIF concluir (ou rodar por fatias com checkpoint) e consolidar falhas por tipo/arquivo.
2. Mapear semântica BSG/XMF contra mais amostras reais (e comparar com Noesis fmt_gamebryo_nif / estruturas conhecidas).
3. Empacotar PyFFI/diec/apitrace como artefatos opcionais reproduzíveis (manifest de bootstrap) em vez de path de lab.
4. Teste smoke no binário empacotado (`makai` build) confirmando que `mcps/gf-gfx` é instalado pelo bootstrap.
5. Captura apitrace do cliente (sessão GL) para confirmar pipeline de render real.

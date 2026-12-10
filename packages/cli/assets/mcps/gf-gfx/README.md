# gf-gfx (Grand Fantasia Graphics Analyzer)

MCP read-only para análise do cliente Grand Fantasia (Gamebryo/NifSkope-era).

## Ferramentas
- `gf_gfx_inventory` — inventário por extensão/tamanho.
- `gf_gfx_scan` — scan resiliente header-only (smp/fsm/dds/nif/kf/kfm), JSONL incremental + checkpoint retomável. Nunca para em erro.
- `gf_gfx_smp_info` / `gf_gfx_fsm_info` — parse de formatos proprietários (SMP2.0, FSM V20090320 / variante MapEditor).
- `gf_gfx_probe_container` — sonda BSG/XMF (header-only).
- `gf_gfx_bsg_info` — parse defensivo de container BSG/BSGBLIB (chunks BLIB, offsets, strings).
- `gf_gfx_nif_info` / `gf_gfx_nif_export_obj` / `gf_gfx_nif_deep_batch` — deep-parse/export OBJ via PyFFI (requer `GF_GFX_PYFFI` apontando para o clone do PyFFI com nif.xml).

## Ambiente
- `GF_GFX_LAB` (opcional): diretório base de scripts/reports/out. Default: próprio diretório do MCP (scripts bundled).
- `GF_GFX_PYFFI` (opcional): caminho do PyFFI (com `pyffi/formats/nif/nifxml/nif.xml`). Necessário só para deep-parse/export NIF.

## Teste
```bash
GF_GFX_PYFFI=/caminho/pyffi python3 scripts/selftest.py /caminho/GrandFantasia
```

## Notas
- Nunca modifica arquivos originais do cliente; exporta para outdir.
- Scan header-only validado: SMP 217/217, FSM 120/120, DDS 55493/55493, NIF/KF/KFM 13517/13517 (GF 7.6.1).
- Deep NIF: usar `gf_gfx_nif_deep_batch` por lote com checkpoint; registra falhas e continua.
- BSG/XMF: parser heurístico/defensivo (estrutura real ainda sendo mapeada por evidência).

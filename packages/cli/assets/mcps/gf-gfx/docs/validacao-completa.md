# Validação completa (scan resiliente, header-only) — 2026-12-09

Scanner: `scripts/gf_scan.py` (lista/OS-walk, header-only, JSONL incremental, checkpoint retomável, nunca para em erro).
Saídas: `/tmp/makai/{smp-all,fsm-all2,dds-all,nifhdr-all2}.jsonl` (+ .ck/.err).

## Resultados
- SMP2.0: **217/217 ok**, 0 bad (magic/nome/w/h/kind, fórmula `rest == w*h`).
- FSM: **120/120 ok**, 0 bad. Duas variantes: "FSM V20090320"+HM0 (113) e "Exported Using MapEditor..." com HM0 (7: S061-S066,S1002).
- DDS: **55493/55493 ok**, 0 bad. FourCC: DXT5 26537, uncompressed 19029, DXT1 8647, DXT3 1280.
- NIF/KF/KFM (header): **13517/13517 ok**, 0 bad. Ext: nif 10147, kf 1703, kfm 1667. Versões NIF/KF: 20.2.0.8 (9942), 20.3.0.9 (1309), 20.1.0.3 (449), 20.0.0.4 (6), 10.2.0.0 (8), 20.3.1.2 (1), 134 sem "Version" no header. KFM: "Gamebryo KFM File Version 2.2.0.0b" (1667).

## Nota
Scan de estrutura profunda NIF (PyFFI) é mais lento e já achou 1 caso incompatível em amostra: `ValueError: array too long` em NiTexturingProperty (char/model, 39/40 ok). Use `scripts/nif_batch_check.py`/lote por diretório para mapear todos os casos, com checkpoint.

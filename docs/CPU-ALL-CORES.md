# CPU-ALL-CORES.md - o tool cpu_usage passa a medir todas as CPUs

## Problema
O tool `cpu_usage` do `system-tools` MCP (`packages/cli/assets/mcps/system-tools/system-tools-mcp.ts`)
lia apenas a primeira linha de `/proc/stat` (a linha `cpu`, que e a media agregada). O resultado
mostrava so o total combinado, sem dizer nada sobre cada nucleo.

## Hardware desta maquina (verificado)
- **64 CPUs logicas**: 2 soquetes x 16 nucleos fisicos x 2 threads (SMT) = 64 logicas, 32 fisicas.
- Intel Xeon E5-2698 v3, 82 GB de RAM. `os.cpus().length` no Bun ja retorna 64.
- `lscpu` "CPU(s) MHz de escala: 48%" e a frequencia media atual vs. a maxima (governador), nao o numero de nucleos.

## Correcao
`cpu_usage` agora:
- le **todas** as linhas `cpuN` de `/proc/stat` (agregado + cada nucleo logico),
- amostra duas leituras (2 ms) e calcula uso de **cada** CPU (user, system, idle, iowait),
- reporta `logical_cores`, `physical_cores`, `threads_per_core` (de `os.cpus()`),
- reporta a carga do sistema (`os.loadavg()`: 1/5/15 min e percentual sobre os nucleos logicos),
- e portatil: no Linux usa `/proc/stat`; no Windows/macOS (sem `/proc`) cai em `os.cpus()`/`os.loadavg()`.

## Verificacao
Chamada MCP real (`initialize` + `tools/call cpu_usage`):
```
logical: 64  physical: 32  threads/core: 2  usage: 20%  load%: 20.5
cores medidas: 64
```
Typecheck limpo. As copias pre-compiladas (`dist` Linux/Windows, cache de bootstrap e a instalacao em
`~/.local/share/makai`) foram sincronizadas com a fonte.

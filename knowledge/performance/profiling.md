# Profiling de Performance

## Objetivo
Identificar gargalos reais antes de otimizar. Profiling responde "onde o tempo está sendo gasto" — sem ele, otimização é chute.

## Conceitos-chave
- **Profiling determinístico**: instrumenta cada chamada de função (cProfile). Preciso, mas overhead ~10-50%
- **Profiling por amostragem**: captura stack trace em intervalos (py-spy, perf). ~1% overhead, menos preciso
- **Flamegraph**: visualização hierárquica de onde o tempo é gasto (largura = tempo total)
- **Frame profiler**: específico para render loop (Tracy, RenderDoc, DevTools)
- **Gargalo (bottleneck)**: o ponto que limita a velocidade — "otimizar qualquer outra coisa é inútil"

## Como funciona
1. **Python (cProfile)**: `python -m cProfile -o output.prof script.py` → análise com `pstats` ou `snakeviz`
2. **Python (py-spy)**: `py-spy record -o profile.svg --pid 1234` — sampling, seguro em produção
3. **Linux perf**: `perf record -g -p 1234` → `perf report` — flamegraph com `perf script | stackcollapse-perf.pl | flamegraph.pl`
4. **Rust/Tracy**: `tracy_client` instrumenta spans → Tracy GUI mostra frame timing, GPU wait, allocs
5. **React DevTools**: Profiler tab → flamegraph de componentes re-renderizados
6. **Node.js**: `node --prof app.js` → `node --prof-process isolate*.log` → flamegraph

## Ideias reutilizáveis para MakaiCode
- `py-spy` para profiles de scripts Python batch (compile de shaders offline)
- `perf` para motor C++ (identificar scanout VSync misses)
- Tracy para o render loop Rust (wgpu) — instrumentar `on_frame` com Tracy spans
- React DevTools Profiler para UI Electron (descobrir por que `DisplaysPopup` re-renderiza 20x/s)

## O que NÃO se aplica
- Profiling não substitui monitoramento — são ferramentas diferentes
- Profiling determinístico não deve rodar em produção (overhead)
- Microbenchmarks (time de uma função isolada) não refletem performance real do sistema

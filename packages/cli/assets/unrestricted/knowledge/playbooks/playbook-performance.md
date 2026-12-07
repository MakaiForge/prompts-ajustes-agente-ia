# Playbook: Diagnóstico de Performance

## Objetivo
Roteiro pra quando o software está lento. Profile primeiro, otimize depois — nunca o contrário.

## 1. DEFINA O PROBLEMA
- O que está lento? (UI, render, startup, compilação, I/O)
- Qual o tempo esperado vs real?
- Desde quando está lento? (regressão ou sempre foi?)

## 2. MEÇA
- **UI Electron**: React DevTools Profiler → flamegraph de componentes
- **Render loop**: Tracy ou frame timing manual (quanto tempo por quadro?)
- **I/O**: `fs.promises` ou `perf` — arquivos grandes estão bloqueando?
- **CPU**: `py-spy` (Python), `perf` (C++/Rust), `node --prof` (Node)

## 3. IDENTIFIQUE O GARGALO
- Qual etapa consome mais tempo? (gráfico de pizza mental)
- GPU ou CPU bound? (GPU 100% → shader/render; CPU 100% → lógica/serialização)
- Cache hit ratio? (pipeline shader recompila toda vez?)
- Memory leak? (VMA aumenta sem parar? GPU VRAM cresce?)

## 4. PRIORIZE
- O gargalo de maior impacto primeiro
- 80% do tempo vem de 20% do código (Pareto)
- Não otimize o que não foi medido

## 5. OTIMIZE
- GPU bound: reduzir resolução, mipmap, shader complexity
- CPU bound: memoização, lazy evaluation, worker thread
- I/O bound: async, stream, cache, buffer
- UI: reduzir re-renders, virtual list, `React.memo`

## 6. VERIFIQUE
- Mediu de novo? A melhoria é real? (antes vs depois)
- Trade-off: mais rápido mas mais complexo? Vale a pena?
- Regressão em outra parte? (memória, bateria, tempo de tela)

## Ideias reutilizáveis para MakaiCode
- Device lost no wgpu → provável VRAM estourada → reduzir resolução de textura
- UI lenta → `disable-gpu` removido? React DevTools Profiler?
- Shader compilation lenta → pipeline cache persiste?
- IPC timeout → `sendSync` no hot path?

## O que NÃO se aplica
- Performance de rede (API lenta) é problema do servidor, não do cliente
- Se o software já roda a 60fps, não mexa
- Micro-otimização (trocar `for` por `while`) raramente vale o esforço

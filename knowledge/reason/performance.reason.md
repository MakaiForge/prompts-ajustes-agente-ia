# Performance — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Software que funciona mas é lento. Performance é trade-off: código mais rápido geralmente é mais complexo, menos legível, e mais propenso a bugs. O segredo é profile primeiro, otimize depois.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| cProfile (Python) | Determinístico, detalhado | Overhead 10-50% | Scripts de build, batch |
| py-spy (Python) | Sampling, ~1% overhead | Menos preciso | Produção, processos longos |
| perf (Linux) | Zero overhead, kernel-level | Difícil de interpretar | Motor C++/Rust |
| Tracy (Rust) | Frame profiler, visual | Instrumentação manual | Render loop, GPU |
| React DevTools Profiler | Flamegraph de componentes | Só React | UI lenta |

**Ver**: `knowledge/python/profiling.md`, `knowledge/performance/bundle.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `knowledge/python/profiling.md` — profiling de scripts Python com py-spy, cProfile
- `knowledge/testing/` — porque teste de performance é prevenção de regressão
- `knowledge/wallpaper-engine/performance.md` — performance específica de renderização
- `knowledge/code-quality/` — porque código limpo é mais fácil de otimizar
- `reason/testing.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Otimização prematura
**Sintoma**: Código complexo "pra performance" mas que nunca foi medido
**Causa**: "Sei que isso é lento" sem evidência
**Solução**: Profile primeiro. O gargalo nunca está onde você acha.

**Anti-padrão**: GPU desabilitado em app desktop
**Sintoma**: UI React lenta, animações travadas
**Causa**: `app.commandLine.appendSwitch('disable-gpu')` no Electron
**Solução**: Remover flag, ativar aceleração GPU

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Profiling foi feito ANTES de otimizar?
- [ ] GPU está ativada no Electron? (`grep disable-gpu main/`)
- [ ] Shaders têm mipmap? (texturas grandes sem mipmap estouram VRAM)
- [ ] Memória: texturas descarregadas quando wallpaper troca?

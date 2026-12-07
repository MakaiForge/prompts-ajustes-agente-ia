# Python Profiling Patterns

## Objetivo
Documentar técnicas de profiling Python a partir do código fonte real do CPython (cProfile, pstats, tracemalloc) e ferramentas open-source (py-spy, memory_profiler), para identificar bottlenecks no MakaiCode — scripts de build, IPC, parsing de scene.json.

## Conceitos-chave
- **cProfile**: profiler determinístico built-in do CPython `Lib/profile.py`. Instrumenta chamadas de função com timer de alta resolução via `os.times()` ou `time.process_time()`.
- **pstats**: módulo `Lib/pstats.py` para análise de arquivos `.prof`. Suporta `sort_stats()` por `cumtime`, `tottime`, `ncalls`, e `print_stats()`.
- **tracemalloc**: módulo `Lib/tracemalloc.py` (PEP 454) para rastrear alocações de memória. Tira snapshots e compara diff por linha/arquivo.
- **py-spy**: amostrador (sampler) de processos Python em execução. Não precisa modificar código. Escrito em Rust. Overhead ~1%.
- **Flamegraph**: visualização hierárquica de call stacks gerada por `py-spy record -o flamegraph.svg`.
- **line_profiler**: mede tempo por linha de código via decorator `@profile`.
- **memory_profiler**: mede uso de memória por linha. Implementa o decorator `@profile` que faz polling de `/proc/self/status` ou `psutil`.

## Como funciona

### cProfile — internals do CPython (profile.py)
```python
class Profile:
    def __init__(self, timer=None, bias=None):
        self.timer = timer or os.times  # default: (utime, stime, cutime, cstime, elapsed)
        self.bias = bias or self.__class__.bias
        self.dispatch = {}

    def run(self, cmd):
        import __main__
        dict = __main__.__dict__
        return self.runctx(cmd, dict, dict)

    def runctx(self, cmd, globals, locals):
        self.enable()
        try:
            exec(cmd, globals, locals)
        finally:
            self.disable()
        return self

    def enable(self):
        # Substitui sys.setprofile com o dispatcher
        if self._enabled:
            return
        sys.setprofile(self.dispatcher)
        self._enabled = True

    def disable(self):
        if self._enabled:
            self._enabled = False
            sys.setprofile(None)
```

O `dispatcher` é chamado a cada evento de call/return/exception do interpretador:
```python
    def dispatcher(self, frame, event, arg):
        self.dispatch[event](self, frame, arg)

    def trace_dispatch_call(self, frame, arg):
        f_code = frame.f_code
        self.cur = timer()
        # Guarda caller/callee na call stack
```

### pstats — análise de resultados (pstats.py)
```python
class Stats:
    def __init__(self, *args, stream=None):
        self.stats = {}  # (filename, line, func_name) -> (ccalls, ncalls, tt, ct, callers)
        self.stream = stream or sys.stdout
        for arg in args:
            if isinstance(arg, str):
                with open(arg, 'rb') as f:
                    self.add(f)
            else:
                self.add(arg)

    def sort_stats(self, *keys):
        for key in keys:
            self.sort_arg = self.SortArg.get(key, key)
            self.stats.sort(key=self.sort_arg)
        return self

    def print_stats(self, *amounts):
        for func, (cc, nc, tt, ct, callers) in self.stats:
            print(f"{nc:>8} {tt:>8.3f} {ct:>8.3f} {func}")
```

### tracemalloc — memory tracking (tracemalloc.py)
```python
class Snapshot:
    def compare_to(self, old_snapshot, group_by='lineno', cumulative=False):
        statistics = []
        for frame, size, count in self._traceback_filter(old_snapshot, group_by, cumulative):
            statistics.append(Statistic(size, count, frame))
        statistics.sort(key=itemgetter(0), reverse=True)
        return statistics

    def _traceback_filter(self, old_snapshot, group_by, cumulative):
        # Subtracts allocations between two snapshots
        ...

start()  # Começa a rastrear alocações
snapshot1 = take_snapshot()
# ... código sob medição ...
snapshot2 = take_snapshot()
stats = snapshot2.compare_to(snapshot1, 'lineno')
for stat in stats[:10]:
    print(f"{stat.size / 1024:.1f} KiB - {stat.count} blocks - {stat.traceback}")
```

### py-spy — sampling profiler (README e docs)
```bash
# Amostrar processo existente por 30s, gerar flamegraph
py-spy record -o flamegraph.svg --pid 12345 --duration 30

# Profile de comando único, sem modificar código
py-spy record -o flamegraph.svg -- python batch_compile.py
```

py-spy funciona lendo `/proc/<pid>/maps` e as Python stack frames da memória do processo alvo. Não precisa de `sys.setprofile()`. Overhead ~1% comparado a 10-50% do cProfile.

### memory_profiler — @profile decorator
```python
@profile  # Este decorator é injetado pelo memory_profiler
def load_textures():
    textures = []
    for path in scene["textures"]:
        textures.append(decode_tex(path))
    return textures
```

```bash
python -m memory_profiler script.py
# Output:
# Line #    Mem usage    Increment  Occurrences   Line Contents
# =============================================================
#      4     45.7 MiB     45.7 MiB           1   @profile
#      5                                         def load_textures():
#      6     45.8 MiB      0.1 MiB           1       textures = []
#      7     52.3 MiB      6.5 MiB          10       for path in scene["textures"]:
```

`memory_profiler` faz polling de `/proc/self/status` (VmRSS) entre cada linha executada.

## Ideias reutilizáveis para MakaiCode

- **cProfile**: medir tempo de compilação de shaders no batch_compile.py. Identificar quais shaders são mais lentos.
- **pstats sort_stats('cumtime')**: ordenar por tempo cumulativo para ver o gargalo real no parsing de scene.json.
- **tracemalloc**: detectar vazamento de memória no cache de texturas — snapshot antes/depois de carregar/descarregar um wallpaper.
- **py-spy record**: amostrar o MakaiCode engine rodando (via subprocess do Python) sem modificar o código Rust. Ver o que o motor faz durante o frame.
- **memory_profiler @profile**: decorar funções de carregamento de texturas e parsing de JSON para ver consumo de memória.
- **Flamegraph**: gerar flamegraph SVG do batch_compile completo para apresentar em relatórios de performance.

## O que NÃO se aplica

- **NÃO substitui profiling do Rust**: o motor MakaiCode em Rust deve ser profileado com `perf`, `flamegraph-rs`, ou `tracy`.
- **NÃO usar cProfile em produção**: overhead de 10-50% é aceitável apenas em dev/staging. Para produção usar `py-spy` (sampling, ~1%).
- **NÃO otimizar prematuramente**: profile primeiro, otimize depois. Gargalo está frequentemente em I/O de disco, não CPU.
- **NÃO confundir wall time vs CPU time**: `time.perf_counter()` é wall time (inclui I/O, sleep). `time.process_time()` é CPU time.

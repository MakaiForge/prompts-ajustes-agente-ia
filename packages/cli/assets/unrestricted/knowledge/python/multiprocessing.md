# Multiprocessing em Python

## Objetivo
Executar tarefas CPU-bound em paralelo real usando múltiplos processos, contornando o GIL do CPython e isolando falhas.

## Conceitos-chave
- Process pool: pool de workers para execução paralela
- CPU-bound vs I/O-bound: multiprocessing para CPU, threads/async para I/O
- Isolamento de processos: crash em um worker não afeta o processo principal
- Comunicação via stdin/stdout JSON-lines para MakaiRPC

## Como funciona
```python
import multiprocessing as mp

def compile_shader(source: str) -> bytes:
    return compile_glsl_to_spirv(source)

with mp.Pool(processes=4) as pool:
    results = pool.map(compile_shader, shader_sources)
```
O MakaiRPC server é executado como processo separado via `subprocess`, comunicando-se por JSON-lines. Se o server crashes, o processo principal não é afetado e um watchdog pode reiniciá-lo automaticamente.

## Ideias reutilizáveis para MakaiCode
- Pool de 4 processos para compilação paralela de shaders (batch).
- MakaiRPC server como subprocesso isolado — crash não derruba a UI.
- Watchdog com timer para reiniciar o servidor automático após falha.

## O que NÃO se aplica
- Tarefas I/O-bound (usar `threading` ou `asyncio`).
- Tarefas que precisam compartilhar estado mutável frequentemente entre processos (overhead de IPC é alto).
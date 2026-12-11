# Threading em Python

## Objetivo
Executar tarefas I/O-bound em background usando threads, entendendo as limitações impostas pelo GIL do CPython.

## Conceitos-chave
- GIL (Global Interpreter Lock): impede execução paralela de bytecode Python em múltiplas threads CPU-bound
- I/O-bound vs CPU-bound: threading ajuda para I/O (rede, disco), não para CPU
- Thread safety: `threading.Lock` para sincronização de acesso a dados compartilhados
- Quando usar e quando NÃO usar threading

## Como funciona
```python
import threading

class SafeCache:
    def __init__(self):
        self._cache = {}
        self._lock = threading.Lock()

    def get(self, key: str) -> object | None:
        with self._lock:
            return self._cache.get(key)

    def set(self, key: str, value: object) -> None:
        with self._lock:
            self._cache[key] = value
```
No contexto MakaiCode, threading é usado para tasks de background no processo Electron main (monitoramento de watchdog, I/O de arquivos, chamadas MakaiRPC). O servidor Python roda em subprocesso separado, eliminando a necessidade de threading para compute. O renderer Rust mantém a GPU em thread única.

## Ideias reutilizáveis para MakaiCode
- `SafeCache` com Lock para cache thread-safe de resultados de IPC no main process do Electron.
- Tasks de background (watchdog, monitor de arquivos) em threads separadas.
- Evitar threading para: compilação de shaders (usar `multiprocessing`), computação GPU (usar Rust/WGPU), cálculos CPU pesados.

## O que NÃO se aplica
- Tarefas CPU-bound (usar `multiprocessing`).
- Compilação de shaders — deve rodar em processo separado.
- Computação GPU — já é single-thread no renderer Rust.
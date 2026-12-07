# Type Hints em Python

## Objetivo
Usar type hints para garantir tipos estáticos, melhorar a legibilidade e possibilitar verificação automatizada do código Python.

## Conceitos-chave
- Tipos básicos: `str`, `int`, `float`, `bool`, `None`
- Tipos genéricos: `list[int]`, `dict[str, Any]`, `tuple[int, str]`
- União de tipos: `str | None` (PEP 604)
- `Callable[[int], str]` para funções como valores tipados
- `Protocol` para subtipagem estrutural (duck typing estático)
- Validação com `mypy --strict` e `pyright`

## Como funciona
```python
from typing import Protocol
from dataclasses import dataclass, field

def process(path: str) -> bool: ...
def find(name: str | None = None) -> str | None: ...

class RPCServer(Protocol):
    def call(self, method: str, params: dict) -> dict: ...

@dataclass(frozen=True)
class Wallpaper:
    path: str
    name: str
    duration: float = 0.0
    metadata: dict[str, str] = field(default_factory=dict)
```
Verificação:
```bash
mypy --strict src/
pyright src/
```

## Ideias reutilizáveis para MakaiCode
- Usar `Protocol` para definir contratos de IPC entre o processo Rust e o servidor Python (ex.: `RPCClient`).
- Dataclasses com `frozen=True` para dados imutáveis de configuração (Wallpaper, Resolution, TextureInfo).
- Type hints em toda a interface tRPC para garantir tipagem fim a fim entre renderer e main process.

## O que NÃO se aplica
- Código dinâmico que depende de duck typing sem hints (ex.: metaprogramação com `__getattr__` arbitrário).
- Validação de tipos em runtime — type hints são estáticos e não substituem validação de dados recebidos via IPC.
# Dataclasses em Python

## Objetivo
Criar classes de dados imutáveis e mutáveis com mínimo de código boilerplate, usando `dataclass` padrão da biblioteca Python.

## Conceitos-chave
- `@dataclass(frozen=True)` — classe imutável (tuple-like)
- `field(default_factory=list/dict)` — valores padrão mutáveis seguros
- `__post_init__` — validação e transformação após a inicialização
- `asinstance(obj)` / `ClassName(**d)` — conversão entre dataclass e dict

## Como funciona
```python
from dataclasses import dataclass, field, asdict

@dataclass(frozen=True)
class Texture:
    id: str
    width: int
    height: int
    format: str
    data: bytes
    mipmaps: bool = False

@dataclass
class Layer:
    kind: str
    source: str
    effects: list[str] = field(default_factory=list)
    config: dict[str, Any] = field(default_factory=dict)

@dataclass
class Resolution:
    width: int
    height: int

    def __post_init__(self):
        if self.width <= 0 or self.height <= 0:
            raise ValueError(f"Invalid resolution: {self.width}x{self.height}")

# Conversão
d = asdict(texture)
texture = Texture(**d)
```

## Ideias reutilizáveis para MakaiCode
- `Texture` com `frozen=True` para representar dados de textura imutáveis no runtime.
- `Resolution` com `__post_init__` para validar dimensões de monitor (aplicável à detecção XRandR).
- `Layer` com `default_factory` para lista/dict mutáveis de efeitos e configuração em cena.

## O que NÃO se aplica
- Classes com lógica de negócio complexa (preferir classes normais com métodos).
- Herança profunda de dataclasses — funciona mas adiciona complexidade desnecessária na maioria dos casos.
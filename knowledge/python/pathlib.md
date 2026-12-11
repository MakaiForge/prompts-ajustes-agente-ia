# pathlib em Python

## Objetivo
Manipular caminhos de arquivos e diretórios de forma cross-platform, substituindo a API legada de `os.path` por objetos `Path`.

## Conceitos-chave
- `Path` como objeto — construção com operador `/`
- Operações comuns: `exists()`, `mkdir()`, `read_text()`, `write_text()`, `glob()`, `iterdir()`
- Resolução: `resolve()`, `relative_to()`, `parent`, `stem`, `suffix`
- Cross-platform: funciona em Linux, macOS e Windows sem alteração de código

## Como funciona
```python
from pathlib import Path

# Construção cross-platform
home = Path.home()
config = home / '.config' / 'opencode'
path = config / 'agents' / 'memory.md'

# Operações comuns
path.exists()
path.mkdir(parents=True, exist_ok=True)
content = path.read_text()
path.write_text(data)
list(path.glob('**/*.md'))
list(path.iterdir())

# Resolução
path.resolve()
path.relative_to(other)
path.parent
path.stem
path.suffix
```

## Ideias reutilizáveis para MakaiCode
- `Path.home() / '.config' / 'opencode'` para resolver diretório de configuração do usuário.
- `glob('**/*.md')` para indexar recursivamente o knowledge base.
- `resolve()` para normalizar caminhos de assets antes de passar para o renderer Rust.

## O que NÃO se aplica
- Manipulação de URLs — usar `urllib.parse` em vez de `pathlib`.
- Concatenação simples de strings de caminho — `os.path.join` ainda funciona, mas `Path` é preferível para consistência.
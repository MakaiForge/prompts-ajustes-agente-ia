# Python Packing & Distribution

## Objetivo
Documentar técnicas de empacotamento Python a partir do código fonte real de projetos open-source (PyInstaller, shiv, pip, black, pytest), para distribuir scripts de build e ferramentas CLI do MakaiCode.

## Conceitos-chave
- **PyInstaller**: empacota Python + dependências em binário standalone. Usa `Analysis` (coleta imports), `PYZ` (bytecode comprimido), `EXE` (monta o executável). Suporta `--onefile` (único arquivo) e `--onedir` (diretório).
- **sys._MEIPASS**: path temporário onde PyInstaller extrai arquivos. Substitui `__file__` em executáveis empacotados.
- **Hidden imports**: imports dinâmicos que o Analysis não detecta. Declarar em `hiddenimports=` na spec.
- **shiv** (LinkedIn): cria `.pyz` zip executável com PIP. Leve, requer Python instalado. Bootstrap descomprime site-packages em `~/.shiv/`.
- **entry_points**: em `pyproject.toml` (`[project.scripts]`), define comandos CLI instaláveis via pip.
- **Nuitka**: compilador Python → C++ nativo. Alternativa mais rápida que PyInstaller para scripts críticos.

## Como funciona

### PyInstaller — Analysis + EXE (building/api.py)
```python
class Analysis(Target):
    def __init__(self, scripts, pathex=None, binaries=None, datas=None, ...):
        # Análise de imports: rastreia módulos importados pelo script
        # Procura em: pathex, site-packages, stdlib
        self.scripts = scripts
        self.binaries = binaries or []
        self.datas = datas or []
        # hiddenimports = módulos não detectados automaticamente
        self.hiddenimports = hiddenimports or []
        self.excludedimports = excludedimports or []

class PYZ(Target):
    """Bytecode comprimido de todos os módulos Python."""
    def __init__(self, pure, name=None):
        self.pure = pure  # lista de módulos Python puros
        # Comprime bytecode com zlib

class EXE(Target):
    """Monta o executável final."""
    def __init__(self, *args, name=None, debug=False, console=True, upx=False, ...):
        # Combina: PYZ (bytecode) + binários + dados + bootloader
        self.name = name
        self.console = console
        self.upx = upx  # compressão UPX de binários
```

### PyInstaller — sys._MEIPASS (loader/pyimod01_os_path.py)
```python
# O bootloader define sys._MEIPASS antes de executar o script
# Aponta para o diretório temporário onde os arquivos foram extraídos

def resource_path(relative_path: str) -> Path:
    """Resolve path de assets tanto em dev quanto empacotado."""
    if getattr(sys, 'frozen', False):
        base = Path(sys._MEIPASS)
    else:
        base = Path(__file__).parent.parent
    return base / relative_path
```

### PyInstaller — .spec file completo
```python
a = Analysis(
    ['scripts/batch_compile.py'],
    pathex=[],
    binaries=[],
    datas=[('shaders/**/*.glsl', 'shaders')],
    hiddenimports=['orjson', 'lz4'],
    excludes=[],
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz, a.scripts, a.binaries, a.datas,
    name='makai-compile',
    debug=False,
    console=True,
    upx=True,
)
```

### shiv — bootstrap (bootstrap.py)
```python
# shiv cria um zip executável com:
# 1. Um bootstrap script (__main__.py) que:
#    - Extrai site-packages para ~/.shiv/<hash>/
#    - Adiciona ao sys.path
#    - Executa o entry point

class Bootstrap:
    def __init__(self, site_packages, ...):
        self.site_packages = site_packages

    def create_archive(self) -> Path:
        # Cria .pyz com estrutura:
        #   __main__.py  (bootstrap)
        #   _shiv_pkg/   (metadata)
        #   site-packages/ (dependencies)
        pass
```

Uso:
```bash
shiv -o makai-compile.pyz -e makai_scripts.batch_compile:main .
python makai-compile.pyz  # extrai e executa
```

### pyproject.toml — entry_points de projetos reais

Black (pyproject.toml):
```toml
[project.scripts]
black = "black:patched_main"
blackd = "black:patched_main_d"
```

pytest (setup.cfg):
```ini
[options.entry_points]
console_scripts =
    pytest = pytest:main
```

pip (pyproject.toml):
```toml
[project.scripts]
pip = "pip._internal.cli.main:main"
pip3 = "pip._internal.cli.main:main"
```

### pyproject.toml padrão MakaiCode:
```toml
[project]
name = "makai-scripts"
version = "0.1.0"
requires-python = ">=3.11"

[project.scripts]
makai-compile = "makai_scripts.batch_compile:main"
makai-validate = "makai_scripts.validate_scene:main"

[build-system]
requires = ["setuptools"]
build-backend = "setuptools.build_meta"
```

## Ideias reutilizáveis para MakaiCode

- **PyInstaller `--onefile`**: distribuir `batch_compile.py` como binário standalone para usuários sem Python instalado.
- **`sys._MEIPASS` + `resource_path()`**: resolver path de shaders (486 arquivos) em dev (`__file__`) vs empacotado (`sys._MEIPASS`).
- **`.spec` file**: incluir todos os shaders WE como `datas` no pacote para distribuição completa.
- **entry_points via pyproject.toml**: criar comandos `makai-compile`, `makai-validate`, `makai-run` instaláveis via `pip install .`.
- **shiv**: distribuição leve de scripts auxiliares (validação, parsing) sem compilação, para ambientes com Python já instalado.
- **Nuitka**: para performance crítica no loop principal do batch compiler, compilar para C++ nativo.

## O que NÃO se aplica

- **NÃO usar PyInstaller para UI Electron**: Electron tem empacotamento próprio (electron-builder, Forge).
- **NÃO incluir motor C++ via PyInstaller**: o motor C++/Rust é binário separado chamado via subprocess.
- **NÃO usar Nuitka se não precisa de performance**: PyInstaller é mais simples e debug-friendly para scripts de build.
- **NÃO usar shiv se Python não estiver instalado**: shiv requer Python no destino. PyInstaller é standalone.

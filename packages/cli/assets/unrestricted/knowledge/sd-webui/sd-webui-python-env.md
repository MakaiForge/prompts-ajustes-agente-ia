# Python Environment para Stable Diffusion WebUI Forge — Venv e Dependências

## Objetivo
Documentar o setup de ambiente Python para Stable Diffusion WebUI Forge, incluindo gestão de venv, instalação de dependências CUDA, resolução de conflitos de versões e problemas comuns por distribuição Linux.

## Conceitos-chave
- **Python 3.10 requirement**: Forge requer estritamente Python 3.10.x (não 3.11+ nem 3.9-). PyTorch 2.3.x e todos os pacotes de IA são compilados para Python 3.10 CP310.
- **pyenv**: Gestor de versões Python — permite ter múltiplas versões instaladas e selecionar qual usar por projeto. Arquivos em `$HOME/.pyenv/versions/`.
- **pyenv versions**: São diretórios em `~/.pyenv/versions/` cada um representando uma instalação Python completa. Symlinks podem ser criados para que scripts hardcoded apontem para versões disponíveis.
- **python -m venv**: Módulo stdlib para criar ambientes virtuais. Em Arch Linux, já vem embutido no pacote `python`. Em Debian/Ubuntu, requer `python3.10-venv`.
- **requirements_arch.txt**: Arquivo de dependências para Arch Linux — inclui CUDA 12.1 wheels de PyTorch, ONNX Runtime GPU, MediaPipe 0.10.13-0.10.15 (compat com protobuf 4.x).
- **requirements_all.txt**: Dependências universais — inclui tudo desde torch até insightface.
- **ONNX Runtime GPU**: Necessário para inference acelerada em GPU em modelos ONNX (ControlNet preprocessors, insightface, mediapipe).
- **CUDA 12.1 wheel index**: `https://download.pytorch.org/whl/cu121` — fonte de wheels PyTorch com suporte CUDA 12.1 para Linux x86_64.
- **BitsAndBytes (`bnb_installer.py`)**: Instalador BitsAndBytes v0.45.3 para quantização 4-bit/8-bit de modelos (reduz uso de VRAM).
- **`TORCH_COMMAND`**: Variável de ambiente no webui-user.sh que define como torch/torchvision são instalados.
- **`REQS_FILE`**: Variável de ambiente que seleciona qual requirements.txt usar para instalação.
- **`venv_dir`**: Caminho do diretório do virtual environment no disk. No IAS WebUI, `/mnt/.../webui/venv`.
- **`python_cmd`**: Caminho para o executável Python a ser usado. Pode apontar para pyenv, venv, ou sistema.
- **`use_venv`**: Flag booleana para activar/desactivar suporte a virtual environment.
- **pip install from PyPI + CUDA index**: Misturar `--extra-index-url` (PyPI como fallback) com CUDA index é a forma correcta de instalar CUDA wheels sem perder dependências de PyPI.
- **pip install with `--index-url` only**: Substitui completamente PyPI pelo CUDA index — funciona para torch mas falha para outros packages (setuptools não está no CUDA index).

## Como funciona
1. WebUI.sh detecta se venv existe em `<script_dir>/venv/`.
2. Se não existe, tenta usar pyenv para instalar Python 3.10.13 (hardcoded).
3. Cria venv com pyenv python: `pyenv_root/versions/3.10.13/bin/python -m venv`.
4. Atualiza pip/setuptools/wheel no venv.
5. Instala requirements do `requirements_all.txt` via `pip install -r`.
6. O `webui-user.sh` permite customizar: python_cmd, venv_dir, TORCH_COMMAND, REQS_FILE.
7. No Arch Linux: pyenv 3.10 existe mas pode não ter a versão exata — symlink resolve.
8. No Arch Linux: `python -m venv` funciona sem pacote extra (diferente de Debian).
9. CUDA 12.1 wheels de PyTorch instalam também drivers nvidia-cuda-* como dependências.
10. Após instalação, o venv contém torch, torchvision, transformers, diffusers, accelerate, etc.

## Ideias reutilizáveis para MakaiCode
- **Python version management via pyenv**: MakaiCode pode usar pyenv para gerenciar versões de Python para ferramentas de build ou scripts auxiliares.
- **venv pattern**: O padrão de venv com symlinks pyenv pode ser replicado para o MakaiCode build system.
- **CUDA index strategy**: A distinção entre `--index-url` (só CUDA) e `--extra-index-url` (PyPI + CUDA) é relevante quando MakaiCode instalar pacotes com dependências GPU.
- **requirements_arch.txt strategy**: Ter um requirements file per-OS para gerir dependências específicas de plataforma é um padrão excelente.
- **`use_venv` flag pattern**: MakaiCode pode adoptar flag similar para desactivar venv quando necessário.
- **`TORCH_COMMAND` env var**: MakaiCode pode usar padrão similar para personalizar instalação de dependências GPU por platform.

## O que NÃO se aplica
- **NÃO se aplica ao MakaiCode**: Forge é uma plataforma de geração de imagens IA, MakaiCode é um renderizador de wallpapers.
- **NÃO se aplica**: SD model checkpoints, LoRA weights, VAE files (formatos de IA, não MakaiCode).
- **NÃO se aplica**: pyenv setup específico de Forge (MakaiCode usa Cargo/Rust para build).
- **NÃO se aplica**: CUDA 12.1 PyTorch wheels (MakaiCode usa wgpu/Vulkán, não PyTorch CUDA).
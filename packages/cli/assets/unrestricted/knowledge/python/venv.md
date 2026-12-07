# Venv e Gestão de Ambiente Python para Projetos de IA

## Objetivo
Documentar o padrão de gestão de ambiente virtual Python (venv) para projetos de IA/Stable Diffusion, incluindo problemas por distribuição Linux, pyenv management e estratégias de instalação.

## Conceitos-chave
- **python3 -m venv**: Cria ambiente virtual isolado com o Python system. Em Arch Linux (CachyOS), já funciona sem pacotes extra porque Python compila com venv embutido. Em Debian/Ubuntu requer `python3.10-venv`.
- **pyenv**: Versões Python geridas por utilizador em `$HOME/.pyenv/versions/`. Cada versão é uma instalação completa de Python. Symlinks permitem que scripts hardcoded apontem para versões disponíveis.
- **venv_dir**: Caminho do diretório do virtual environment. Tipicamente `<project>/venv/`. No IAS WebUI, `/mnt/.../webui/venv`.
- **python_cmd**: Executável Python a usar. Pode apontar para venv, pyenv, ou system Python. O webui.sh tenta python3.10 → python3 → pyenv como fallback.
- **use_venv**: Flag booleana no webui.sh para activar/desactivar venv support.
- **TORCH_COMMAND**: Variável de ambiente que define como torch/torchvision são instalados (pode incluir CUDA index URL).
- **REQS_FILE**: Seleciona qual requirements.txt usar para instalação de dependências.
- **requirements_arch.txt**: Dependências para Arch Linux — inclui wheels CUDA 12.1, ONNX GPU, MediaPipe compat.
- **requirements_all.txt**: Dependências universais compatíveis com Python 3.10.
- **--extra-index-url**: Adiciona PyPI como fallback quando se usa índice CUDA alternativo. Resolve conflitos de packages que não existem no CUDA index (setuptools, wheel).
- **python3.10 vs python3**: No Arch Linux, `python3` = Python 3.14.x (não compatível com SD). Python 3.10 via pyenv é necessário para compatibilidade com SD Forge.
- **LD_PRELOAD /usr/lib/libtcmalloc_minimal.so.4**: TCMalloc for Google Performance Tools — melhora performance de alocação de memória mas conflita com sandbox do Electron (não funciona).

## Como funciona
1. Criar venv: `python3.10 -m venv <project>/venv`
2. Activar: `source <project>/venv/bin/activate`
3. Actualizar pip: `pip install --upgrade pip setuptools wheel`
4. Instalar requirements: `pip install -r requirements.txt`
5. Verificar imports: `python -c "import torch; print(torch.cuda.is_available())"`
6. No Arch Linux sem pyenv: criar symlink `3.10.13 → 3.10.11` em `~/.pyenv/versions/`
7. No venv existente: webui.sh detecta `venv/` directory e usa o Python do venv directamente.

## Ideias reutilizáveis para MakaiCode
- **venv isolation**: O padrão de venv isolado por projeto pode ser replicado para o MakaiCode build system se usar Python para ferramentas auxiliares.
- **Symlink pattern**: Symlinks pyenv para versões hardcoded — útil para compatibilidade entre sistemas.
- **--extra-index-url pattern**: Misturar índices PyPI + CUDA é relevante para qualquer projeto que precise pacotes de múltiplas fontes.
- **python_cmd fallback**: O padrão de tentar várias versões Python em ordem de prioridade pode ser adaptado para MakaiCode.
- **use_venv flag**: Flag para desactivar venv quando o utilizador prefere usar system Python — útil para debugging.

## O que NÃO se aplica
- **NÃO se aplica ao MakaiCode**: MakaiCode não usa Python para runtime (usa Rust/wgpu). O conhecimento é para quando o MakaiCode precisar de ferramentas auxiliares Python.
- **NÃO se aplica**: Modelos SD, checkpoints, LoRA weights.
- **NÃO se aplica**: PyTorch CUDA wheels (MakaiCode usa wgpu/Vulkan para GPU).
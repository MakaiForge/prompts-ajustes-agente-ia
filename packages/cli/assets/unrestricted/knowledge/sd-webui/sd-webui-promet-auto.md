# Promet Auto — Sistema AI de Automação de Prompts do IAS WebUI

## Objetivo
Documentar o sistema promet_auto: um projetinho AI personalizado dentro do IAS WebUI que automatiza a geração de prompts usando PyQt5 GUI, model selection, wildcard loading e error correction.

## Conceitos-chave
- **promet_auto/**: Diretório com 13 Python files (~1601 linhas totais) — sistema AI completo de geração de prompts.
- **PyQt5 GUI (`interface_grafica.py`, 337 linhas)**: Interface gráfica desktop com Fusion style (Qt native look) que permite gerar prompts com IA sem abrir o browser. Usa widgets: input de prompt, seleção de modelo, slider de parâmetros, botão de geração.
- **`main.py` (26 linhas)**: Entry point — inicia QApplication, carrega wildcards e modelos, mostra GUI.
- **`prompt_ai.py` (299 linhas)**: Motor principal de geração de prompts com IA — usa LLM API para transformar descrições em prompts detalhados para Stable Diffusion.
- **`prompt_generator.py` (209 linhas)**: Gera prompts completos combinando negative prompts, positive prompts, estilos e parâmetros. Suporta templates e wildcards.
- **`model_selector.py` (146 linhas)**: Seleciona modelos SD adequados com base no tipo de geração desejada — lista checkpoints disponíveis, compara compatibilidade, sugere VAE/LORA.
- **`adetailer_manager.py` (188 linhas)**: Gerencia ADetailer — seleciona modelos YOLO detetores, configura thresholds de confiança, define regiões de inpainting automático (faces, mãos, corpos).
- **`error_corrector.py` (182 linhas)**: Correção de erros em prompts — detecta syntax errors em bracket notation `()`, corrige prompts incompatíveis com o modelo selecionado, sugere alternativas.
- **`ai_cli.py` (95 linhas)**: Interface CLI para operação de prompt via linha de comando — útil para batch processing e automação sem GUI.
- **`wildcard_loader.py` (119 linhas)**: Carrega wildcards de `extensions/sd-dynamic-prompts/wildcards/` — suporta ficheiros .txt com listas de palavras alternativas para geração combinatoria.
- **`ai_system_prompt.txt`**: Template de system prompt usado pela IA para gerar prompts de alta qualidade para SD.
- **`download_nsfw_plus.sh`**: Script de download de modelos NSFW adicionais (marcador de conteúdo adulto).
- **`run.sh`**: Launcher do promet_auto.
- **`requirements.txt`**: Dependências específicas do promet_auto (PyQt5, requests, etc.).

## Como funciona
1. `main.py` inicia PyQt5 app Fusion style.
2. `interface_grafica.py` mostra GUI com campos de prompt, model selector, parâmetros.
3. `model_selector.py` carrega checkpoints disponíveis de `models/Stable-diffusion/`.
4. `ai_cli.py` ou GUI chama `prompt_ai.py` com descrição do utilizador.
5. `prompt_ai.py` envia descrição para API LLM e recebe prompt detalhado.
6. `prompt_generator.py` formata o prompt com negative prompt, estilo, parâmetros.
7. `error_corrector.py` valida o prompt final (brackets, compatibilidade com modelo).
8. `wildcard_loader.py` injecta tokens wildcard aleatórios se ativado.
9. `adetailer_manager.py` configura ADetailer automaticamente se detetar que é necessário.
10. Prompt é copiado para clipboard ou enviado diretamente ao WebUI via API.

## Ideias reutilizáveis para MakaiCode
- **CLI + GUI dual pattern**: promet_auto tem tanto interface PyQt5 quanto CLI (`ai_cli.py`) — MakaiCode pode adoptar padrão similar com GUI Electron + CLI rust.
- **Model selector pattern**: A seleção inteligente de modelos com base no tipo de saída é relevante para MakaiCode selecionar shaders/effects com base no contexto.
- **Error corrector**: Padrão de validação e correção automática de input pode ser usado no MakaiCode para validar parâmetros de renderização.
- **Wildcard/combinatorial system**: O wildcard loader pode inspirar MakaiCode a usar variações aleatórias em assets de wallpaper.
- **System prompt template**: O uso de templates de system prompt é relevante se MakaiCode integrar IA para descrição de wallpaper scenes.

## O que NÃO se aplica
- **NÃO se aplica ao MakaiCode**: Prompt generation para Stable Diffusion não é relevante para render de wallpapers.
- **NÃO se aplica**: PyQt5 (MakaiCode usa Electron/React para GUI).
- **NÃO se aplica**: Content NSFW (o download script é para modelos adultos).
- **NÃO se aplica**: SD checkpoints (MakaiCode usa .tex/.json formats).
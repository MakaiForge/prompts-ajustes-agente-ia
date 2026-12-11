# Padrões Python no Projeto

## Objetivo
Definir as convenções de uso de Python no MakaiCode Wallpaper Engine, incluindo ambiente virtual, comunicação IPC com Electron e estrutura do backend RPC.

## Conceitos-chave
- venv obrigatório em `app/_venv/` — nunca usar Python do sistema
- Verificar versão Python ao iniciar qualquer operação
- IPC via JSON-lines sobre stdin/stdout com o processo Main do Electron
- `MakaiRPC` como classe bridge: spawn do Python, escrita de comandos e leitura de respostas
- Servidor `server.py` com 53+ métodos RPC stateless
- Type hints em TODAS as funções públicas
- Docstrings no padrão Google
- `_venv/` nunca versionado no git
- Dependências fixas em `requirements.txt`

## Como funciona
Quando o Main Process precisa executar operações Python, faz spawn de `server.py` dentro do venv (`app/_venv/bin/python3`) e comunica por stdin/stdout usando JSON-lines. Cada comando é uma linha JSON; respostas são linhas JSON correspondentes. A classe `MakaiRPC` encapsula todo o ciclo de vida da comunicação. Os métodos do servidor são stateless quando possível; estado compartilhado é mantido em singleton. Ao iniciar, verifica-se a versão do Python no venv antes de qualquer operação.

## Ideias reutilizáveis para MakaiCode
- Toda operação Python deve ser executada dentro do venv dedicado — nunca assumir Python global
- Manter a classe `MakaiRPC` como única interface Python→Main — centralizar a comunicação
- Type hints e docstrings no padrão Google melhoram a manutenibilidade e integração com ferramentas
- Arquivo `requirements.txt` com versões fixas evita incompatibilidades entre ambientes
- Estrutura stateless para métodos RPC facilita testes e paralelismo
- O caminho do venv deve ser configurável (não hardcoded) para permitir portability

## O que NÃO se aplica
- Não se aplica a código Python de aplicações web ou scripts standalone
- Não se aplica a protocolos diferentes de JSON-lines (não usar pickle, marshal, etc.)
- Não se aplica a dependências de build ou compilação (Cython, setuptools, etc.)
- Não se aplica a testes unitários Python (pytest, unittest) — esses seguem convenções separadas
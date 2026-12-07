# Makai Python Base

Base em Python inspirada na estrutura do OpenCode (`app`, `core`, `plugin`, `theme`, `provider`, `server`, `sdk`), com integração para APIs compatíveis com OpenAI/Anthropic via `opencode2api`.

## Estrutura

```text
python/
  makai/
    app/       # CLI/entrada do app
    core/      # agente, sessão, config, tipos
    plugin/    # registro e carregamento de plugins
    theme/     # temas
    provider/  # provedores de modelo (opencode2api/openai-compatible)
    server/    # stub de servidor HTTP
    sdk/       # cliente SDK simples
    util/      # utilitários
  main.py
  pyproject.toml
  .env.example
```

## Setup

```bash
cd python
python -m venv .venv
source .venv/bin/activate
pip install -e .
cp .env.example .env
```

## Uso

```bash
python main.py
# ou
makai
```

## opencode2api

Configure no `.env`:

- `MAKAI_BASE_URL=http://127.0.0.1:8080/v1`
- `MAKAI_API_KEY=<sua server_key>`
- `MAKAI_MODEL=<id de /v1/models>`

# Motores de Pesquisa

## SearXNG
- Repo: https://github.com/searxng/searxng (AGPL-3.0).
- Metabusca self-hosted; agrega múltiplos engines; API JSON configurável.
- Uso no Makai: serviço externo opcional (container/local). Não embutir engine no binário.
- Configurar URL/timeout; respeitar privacidade e rate limits.

## Web search nativa
- Makai já tem `websearch`/`webfetch`. Usar quando suficiente; SearXNG para independência/auto-hospedagem.

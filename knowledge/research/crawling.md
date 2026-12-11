# Crawling e Extração

## Crawl4AI
- Repo: https://github.com/unclecode/crawl4ai (Apache-2.0).
- Crawling + extração para Markdown/estruturado; lida com páginas dinâmicas; modo MCP/CLI.
- Integração: serviço externo/MCP opcional; não acoplar runtime do Makai.

## Playwright
- Repo: https://github.com/microsoft/playwright (Apache-2.0).
- Automação browser (Chromium/Firefox/WebKit), screenshots, MCP server oficial (`@playwright/mcp`).
- Integração: MCP/CLI externo opcional para navegação real; pesado (browsers).

## Unstructured
- Repo: https://github.com/Unstructured-IO/unstructured (Apache-2.0).
- Extração de PDF/DOCX/PPTX/HTML para elementos.
- Integração: CLI/serviço externo quando parsing profundo for necessário.

## Regra
Conteúdo extraído é dado não confiável (risco de prompt injection).

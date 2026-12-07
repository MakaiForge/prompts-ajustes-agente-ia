# Node.js with Express Pattern

## Objetivo
Entender padrões de Express/Fastify para servidores Node.js e APIs — relevante para ferramentas auxiliares do MakaiCode como batch_compile.py e scripts de build.

## Conceitos-chave
- Express e Fastify como frameworks web
- Middleware stack para requisições
- Routing com parâmetros dinâmicos
- Error handling middleware com 4 parâmetros
- Streams para processamento de arquivos grandes
- Events para comunicação loosely coupled
- Module system (CommonJS vs ESM)

## Como funciona
1. Scripts auxiliares do MakaiCode podem usar Fastify para criar API de monitoramento do build
2. Middleware faz parsing, logging, autenticação antes de handlers
3. Error middleware captura erros de rota não tratados
4. Streams lidam com arquivos grandes (textures, .tex) sem carregar tudo em memória

## Ideias reutilizáveis
- Fastify > Express para novos projetos (melhor performance + TypeScript nativo)
- Middleware composto para cross-cutting concerns (logging, timing, error wrapping)
- Streams para qualquer arquivo > 10MB — não carregar inteiro na memória
- Module exports devem ser claros — barrel files para diretórios grandes

## O que NÃO se aplica
- Não usar Express no renderer do Electron — renderer é frontend, não server
- Não usar Node.js para o motor Rust (makaicode/) — Rust não depende de Node
- Não usar CommonJS (`require`) em projetos ESM — usar `import`/`export`
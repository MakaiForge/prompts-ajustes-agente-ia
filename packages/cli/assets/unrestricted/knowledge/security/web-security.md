# Web Security Basics

## Objetivo
Padrões de segurança web aplicáveis ao MakaiUI e ferramentas auxiliares — XSS, CSRF, CORS, sanitization.

## Conceitos-chave
- XSS (Cross-Site Scripting): injeção de scripts maliciosos no DOM
- CSRF (Cross-Site Request Forgery): ações não autorizadas via cookies
- CORS (Cross-Origin Resource Sharing): controlar quem acessa sua API
- Input sanitization: escapar/remover conteúdo perigoso
- HTTPS e certificates para comunicação segura
- Same-origin policy e como contorná-la corretamente

## Como funciona
1. React escape strings por padrão em JSX — XSS mitigado automaticamente
2. tRPC comunica via IPC do Electron (não via HTTP) — sem CORS issues no renderer
3. Para scripts helper que fazem requests HTTP: usar HTTPS sempre
4. Sanitizar qualquer conteúdo HTML dinâmico com DOMPurify antes de renderizar

## Ideias reutilizáveis
- React JSX já protege contra XSS padrão — não é necessário escape manual em templates
- Para rich-text rendering: usar DOMPurify.sanitize(content) antes de innerHTML
- Electron IPC é seguro por padrão — não expõe rede HTTP diretamente
- Todos os requests para APIs externas devem usar HTTPS

## O que NÃO se aplica
- Não configurar `dangerouslySetInnerHTML` sem sanitização
- Não confiar em `window.location` params sem validação
- Não desabilitar CSP para facilitar development — manter CSP restritivo mesmo em dev
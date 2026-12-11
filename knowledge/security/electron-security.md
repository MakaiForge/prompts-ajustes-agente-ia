# Electron Security Patterns

## Objetivo
Padrões de segurança para aplicações Electron como o MakaiUI — proteger renderer contra exploits comuns.

## Conceitos-chave
- Context isolation — renderer acessa apenas APIs expostas via contextBridge
- Content Security Policy (CSP) — restringe scripts e recursos carregados
- Disable Node.js integration no renderer — `nodeIntegration: false`
- protocol.registerFileProtocol — servir arquivos locais de forma segura
- sanitização de entrada — evitar XSS em templates HTML
- safe storage para credenciais — electron-store com criptografia

## Como funciona
1. MakaiUI usa contextBridge para expor APIs tRPC ao renderer de forma segura
2. preload.ts é a ponte única entre main e renderer — sem acesso direto a Node
3. Cada rota do TanStack Router é carregada com CSP adequado
4. Assets (ícones, imagens) são servidos via protocol seguro

## Ideias reutilizáveis
- Sempre `nodeIntegration: false` + `contextIsolation: true` em renderer
- Usar contextBridge apenas para APIs necessárias — minimizar superfície de ataque
- CSP headers no index.html restringem inline scripts, eval, etc.
- Validar e sanitizar qualquer input do usuário antes de renderizar

## O que NÃO se aplica
- Não usar `nodeIntegration: true` no renderer — abre vulnerabilidades graves
- Não usar `eval()` ou `new Function()` — desabilitado por CSP
- Não confiar em conteúdo externo sem sanitização
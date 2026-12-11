# Padrões IPC Electron

## Objetivo
Estabelecer os padrões de comunicação entre Renderer (React/TypeScript), Main Process (Node) e Python Backend no MakaiCode Wallpaper Engine, usando tRPC para o canal renderer↔main e JSON-lines para main↔python.

## Conceitos-chave
- Renderer ↔ Main via tRPC (HTTP-like, type-safe)
- Main ↔ Python via `spawn("python3", ["server.py", "--stdio"])` com JSON-lines over stdin/stdout
- `ipcRenderer.invoke()` para chamadas async do renderer ao main
- venv obrigatório em caminho fixo — nunca Python do sistema
- Protocolo JSON-lines: uma linha JSON por mensagem no stdin/stdout
- Timeout por requisição para evitar deadlock
- Error patterns: retry com backoff, restart automático do processo Python, fallback com log

## Como funciona
O renderer chama procedures tRPC que são roteadas pelo Main Process. Para operações que envolvem o backend Python, o Main Process faz spawn de `server.py` dentro do venv (`app/_venv/bin/python3`) e comunica via JSON-lines por stdin/stdout. Cada requisição tem timeout configurado; se o processo Python morre, o main tenta restart automático. Respostas inválidas são logadas e retornam fallback ao renderer. A verificação da versão do Python ocorre na inicialização do serviço.

## Ideias reutilizáveis para MakaiCode
- Usar o mesmo padrão tRPC (renderer↔main) para qualquer comunicação IPC no projeto MakaiCode
- Manter protocolo texto simples (JSON-lines) para qualquer backend externo
- Implementar timeout + retry em todos os chamados IPC para evitar travamentos
- Isolar o backend Python em venv dedicado — nunca depender da instalação global
- Registrar todos os métodos RPC em um único ponto (router) para facilitar manutenção
- Aplicar error handling uniforme: timeout → backoff, processo morto → restart, resposta inválida → log + fallback

## O que NÃO se aplica
- Não se aplica à comunicação entre processos C++ (motor MakaiCode) e Rust
- Não se aplica a IPC via SharedMemory ou sockets Unix (usar apenas tRPC e JSON-lines)
- Não se aplica a comunicação renderer↔renderer dentro do mesmo processo
- Não se aplica a protocolos binários ou serialização MessagePack
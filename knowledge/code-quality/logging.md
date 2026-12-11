# Logging Best Practices

## Objetivo
Estabelecer um padrão de logging consistente para o MakaiCode engine, garantindo diagnóstico eficaz em produção sem perder performance durante a renderização em tempo real.

## Conceitos-chave
- **Levels hierárquicos**: DEBUG (diagnóstico), INFO (operacional), WARN (recuperável), ERROR (bloqueante)
- **Formato estruturado**: `[YYYY-MM-DD HH:MM] LEVEL module::function mensagem`
- **Crates Rust**: `log` para macros básicas, `tracing` para spans e contexto estruturado
- **Locais-chave**: GPU init, carregamento de wallpaper, aplicação de efeitos, resize events, erros IPC, ciclo de sessão

## Como funciona
1. Usar `tracing::{info, warn, error, debug}` em vez de `println!` ou `eprintln!`
2. Incluir contexto útil em cada mensagem (ex.: caminho do shader, dimensões, ID do monitor)
3. Configurar o subscriber no `main.rs` para filtrar por level em produção (INFO por padrão, DEBUG em dev)
4. Para frames grandes (ex.: 4K), evitar log do conteúdo do frame — log apenas metadados (dimensions, format)
5. Errors de GPU (device lost) devem sempre usar `error!` com o erro completo para facilitar diagnóstico pós-mortem

## Ideias reutilizáveis para MakaiCode
- O formato `[YYYY-MM-DD HH:MM] LEVEL module::function` serve como padrão para todos os 4 módulos (compat, runtime, renderer, desktop)
- Ao implementar um novo DE adapter, adicionar logs nos métodos `setup`, `set_wallpaper` e `keep_below` para rastrear o comportamento por ambiente
- Para o IPC renderer↔Electron, logar cada mensagem RECEBIDA e ENVIADA em DEBUG para facilitar debugging de comunicação

## O que NÃO se aplica
- Não se aplica a logging de performance (métricas de framerate devem usar outro mecanismo)
- Não se aplica a logging de shader compilation (o preprocessor usa `console_error` no browser context)
- Não se aplica a configuração de log no Electron UI (UI usa seu próprio sistema de logging via DevTools)

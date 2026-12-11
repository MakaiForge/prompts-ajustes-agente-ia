## Objetivo

Definir o uso de tRPC como camada de RPC type-safe entre o renderer React e o main process Electron, eliminando a necessidade de contratos de API explícitos e garantindo compatibilidade de tipos em toda a cadeia de comunicação.

## Conceitos-chave

- **tRPC (Type-safe RPC)**: Biblioteca que permite chamar procedures do servidor (main process) diretamente do cliente (renderer) sem serialização manual de tipos. Os tipos são inferidos automaticamente a partir da definição do router.
- **Router**: Objeto central que agrupa procedures organizadas por contexto (ex.: `wallpaperRouter`, `displayRouter`, `settingsRouter`). O router é a unidade de tipagem compartilhada entre main e renderer.
- **Procedures**: Funções exportadas pelo router que podem ser queries (leitura) ou mutations (escrita). Cada procedure recebe input validado e retorna um tipo inferido.
- **Queries vs Mutations**: Queries (`getWallpapers`, `getDisplays`) são idempotentes e usadas para leitura de dados. Mutations (`installWallpaper`, `deletePlaylist`) modificam estado e não são cacheadas.
- **Procedures de contexto**: Procedures do tRPC podem acessar o contexto da requisição (session, auth, metadata) passado via `trpc.createContextFactory`.
- **Error handling**: Erros do main process são propagados ao renderer como instâncias de `TRPCError` com código (`UNKNOWN`, `NOT_FOUND`, `BAD_REQUEST`, `INTERNAL_SERVER_ERROR`) e mensagem legível.
- **Batch calls**: tRPC suporta batching de múltiplas chamadas em uma única requisição HTTP, reduzindo latência em operações que carregam dados relacionados (ex.: wallpaper + metadata + compatibility).

## Como funciona

1. O main process cria um tRPC router com procedures agrupadas por domínio (wallpaper, display, playlist, settings).
2. Cada procedure define `input` e `output` com schemas Zod, permitindo validação automática e inferência de tipos.
3. O renderer cria um tRPC proxy client (`@trpc/client`) que vincula ao router do main process via context bridge (Electron preload).
4. No renderer, o componente React chama `trpc.wallpaper.list.query({ status: 'installed' })` diretamente — sem HTTP manual, sem serialização.
5. tRPC serializa a chamada via WebSockets ou HTTP, envia para o main process, executa a procedure e retorna o resultado.
6. Se a procedure lança um erro, tRPC formata como `TRPCError` com código e mensagem, que chega ao renderer como exceção tipada.
7. O renderer trata erros via `try/catch` na query/mutation ou via `onError` callback do trpc client.
8. TanStack Query integra-se com tRPC para cache automático, refetching, optimistic updates e estado de loading/error.

## Ideias reutilizáveis para MakaiCode

- **Router como contratos de módulo**: O padrão de router do tRPC pode ser adaptado para o daemon MakaiCode — cada módulo (renderer, pipeline, runtime) expõe procedures que o CLI ou UI invoca via IPC.
- **Input/output validation com Zod**: A abordagem de validar inputs antes de processar é diretamente aplicável ao compilador de shaders MakaiCode, onde parâmetros de efeito (resolution, presets) devem ser validados antes da execução.
- **Error codes tipados**: Os códigos de erro do tRPC (`NOT_FOUND`, `BAD_REQUEST`, `INTERNAL`) fornecem um modelo para o MakaiCode comunicar falhas de compilação, device lost, ou shader inválido com semântica clara.
- **Batching para carregamento inicial**: O batching de tRPC pode ser replicado no MakaiCode quando o renderer precisa carregar múltiplos recursos (texturas, shaders, pipelines) de uma vez, minimizando roundtrips de IPC.
- **Context propagation**: O padrão de contexto do tRPC (passando session, config, logger) pode ser adaptado para o pipeline MakaiCode, onde cada stage tem acesso a um contexto compartilhado (logger, metrics, config).

## O que NÃO se aplica ao nosso runtime

- HTTP público com REST conventions: tRPC é RPC interno, não segue convenções REST de URLs / métodos HTTP para CRUD.
- API pública para terceiros: tRPC é usado apenas entre renderer e main process do mesmo app Electron — não é uma API aberta.
- Versionamento de endpoint URL: tRPC usa o router inteiro como contrato — mudanças quebram o tipagem no compile, eliminando a necessidade de versionamento por prefixo de rota.
- Paginação manual no tRPC: Procedures do tRPC retornam dados diretamente — a paginação (se necessária) é responsabilidade da procedure interna, não do cliente construir URLs com `?page=`.
- Status codes HTTP explícitos: tRPC abstrai HTTP — erros são `TRPCError` com códigos semânticos, não códigos HTTP brutos.